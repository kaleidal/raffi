import { getAddons, getLibrary, getTraktStatus, type Addon } from "../db/db";
import {
    fetchAddonHomeSections,
    fetchHeroTitlesFromCatalogSource,
    getHeroCatalogSourceOptions,
} from "../library/addons/addonCatalogs";
import { sanitizeCatalogTitles } from "../library/catalogQuality";
import { getPopularTitles } from "../library/library";
import type { PopularTitleMeta } from "../library/types/popular_types";
import { mapWithConcurrency } from "../utils/mapWithConcurrency";
import { loadWatchingItem, type LoadedWatchingItem } from "./continueWatching";
import { pickHeroTitle } from "./featured";
import {
    getStoredHomeHeroSource,
    HOME_HERO_SOURCE_CINEMETA,
    HOME_HERO_SOURCE_TRAKT_RECOMMENDATIONS,
} from "./heroSettings";
import { fetchRecommendedTitles, uniqueTitles } from "./homeRows";

const HOME_REFRESH_EVENT = "raffi:home-refresh";
const WATCHING_BATCH = 24;
const POPULAR_COUNT = 20;

type HeroOptions = { preserveCurrent?: boolean };
type HomeSection = { id: string; title: string; titles: PopularTitleMeta[] };

const isLoaded = (item: LoadedWatchingItem | null): item is LoadedWatchingItem => item !== null;

/** Everything Home shows, kept up to date for as long as it's started. */
export class HomeFeed {
    ready = $state(false);
    featured = $state.raw<PopularTitleMeta | null>(null);
    watching = $state.raw<LoadedWatchingItem[]>([]);
    watchingLoaded = $state(false);
    popular = $state.raw<PopularTitleMeta[]>([]);
    recommendations = $state.raw<PopularTitleMeta[]>([]);
    addonSections = $state.raw<HomeSection[]>([]);
    addonSectionsLoading = $state(false);

    private heroPool: PopularTitleMeta[] = [];
    private watchingLoad = 0;

    start() {
        void this.loadWatching();
        void this.load();

        const refresh = async (event: Event) => {
            const addons = await getAddons();
            const preserveCurrent = event instanceof CustomEvent ? event.detail?.preserveHero !== false : true;
            this.refreshPersonalSections(addons, { preserveCurrent });
        };
        window.addEventListener(HOME_REFRESH_EVENT, refresh);
        return () => window.removeEventListener(HOME_REFRESH_EVENT, refresh);
    }

    pickFeatured(options: HeroOptions = {}) {
        const selected = pickHeroTitle(this.heroPool, this.popular, this.featured, getStoredHomeHeroSource(), options);
        if (selected) this.featured = selected;
    }

    dropWatching(imdbId: string) {
        this.watching = this.watching.filter((item) => item.meta.imdb_id !== imdbId);
    }

    async load() {
        let addons: Addon[] | undefined;
        try {
            const [movies, series, installedAddons] = await Promise.all([
                getPopularTitles("movie"),
                getPopularTitles("series"),
                getAddons(),
            ]);
            addons = installedAddons;
            this.applyPopular(movies, series);
        } catch (error) {
            console.error("Failed to load home data", error);
        }
        this.ready = true;
        this.refreshPersonalSections(addons, { preserveCurrent: true });
    }

    private applyPopular(movies: PopularTitleMeta[], series: PopularTitleMeta[]) {
        const titles = sanitizeCatalogTitles([...movies, ...series]);
        if (titles.length === 0) return;
        titles.sort((a, b) => (b.popularities.moviedb || 0) - (a.popularities.moviedb || 0));
        this.popular = uniqueTitles(titles.slice(0, POPULAR_COUNT));
    }

    private refreshPersonalSections(addons: Addon[] | undefined, options: HeroOptions) {
        void this.loadWatching();
        void this.loadAddonSections(addons);
        const heroWaitsForTrakt = getStoredHomeHeroSource() === HOME_HERO_SOURCE_TRAKT_RECOMMENDATIONS;
        void this.loadRecommendations().then(() => {
            if (heroWaitsForTrakt) void this.loadHeroPool(addons, options);
        });
        if (!heroWaitsForTrakt) void this.loadHeroPool(addons, options);
    }

    private async loadWatching() {
        const load = ++this.watchingLoad;
        const previousById = new Map(this.watching.map((item) => [item.meta.imdb_id, item]));
        const library = await getLibrary();
        const recent = library
            .filter((item) => item.shown !== false && !item.completed_at)
            .sort((a, b) => new Date(b.last_watched).getTime() - new Date(a.last_watched).getTime());

        const loaded: LoadedWatchingItem[] = [];
        for (let offset = 0; offset < recent.length; offset += WATCHING_BATCH) {
            const batch = await mapWithConcurrency(recent.slice(offset, offset + WATCHING_BATCH), 6, (item) =>
                loadWatchingItem(item, previousById.get(item.imdb_id)),
            );
            if (load !== this.watchingLoad) return;
            loaded.push(...batch.filter(isLoaded));
            if (this.watching.length === 0) this.watching = [...loaded];
        }
        this.watching = loaded;
        this.watchingLoaded = true;
    }

    private async loadAddonSections(installed?: Addon[]) {
        this.addonSectionsLoading = true;
        try {
            const sections = await fetchAddonHomeSections(installed ?? (await getAddons()));
            this.addonSections = sections
                .map((section) => ({ ...section, titles: sanitizeCatalogTitles(section.titles) }))
                .filter((section) => section.titles.length > 0);
        } catch (error) {
            console.error("Failed to refresh addon sections", error);
            this.addonSections = [];
        } finally {
            this.addonSectionsLoading = false;
        }
    }

    private async loadRecommendations() {
        try {
            const status = await getTraktStatus();
            this.recommendations = status.connected && status.configured ? await fetchRecommendedTitles() : [];
        } catch (error) {
            console.error("Failed to load Trakt recommendations", error);
            this.recommendations = [];
        }
    }

    private async loadHeroPool(installed: Addon[] | undefined, options: HeroOptions) {
        try {
            this.heroPool = (await this.titlesFromHeroSource(installed)) ?? this.popular;
        } catch (error) {
            console.error("Failed to refresh hero source", error);
            this.heroPool = this.popular;
        }
        this.pickFeatured(options);
    }

    /** Titles from the source picked in Settings, or null when it has none to offer. */
    private async titlesFromHeroSource(installed: Addon[] | undefined) {
        const source = getStoredHomeHeroSource();
        if (source === HOME_HERO_SOURCE_CINEMETA) return null;
        if (source === HOME_HERO_SOURCE_TRAKT_RECOMMENDATIONS) {
            return this.recommendations.length > 0 ? this.recommendations : null;
        }
        const option = getHeroCatalogSourceOptions(installed ?? (await getAddons())).find(({ id }) => id === source);
        if (!option) return null;
        const titles = sanitizeCatalogTitles(await fetchHeroTitlesFromCatalogSource(option));
        return titles.length > 0 ? titles : null;
    }
}
