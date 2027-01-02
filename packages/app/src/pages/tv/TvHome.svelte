<script module lang="ts">
    import { HomeFeed } from "../../lib/home/homeFeed.svelte";
    import type { GenrePick } from "../../lib/tv/stage/homeGenres";

    /** Outlives the page, so coming back to Home shows it at once, with the same featured title. */
    const feed = new HomeFeed();

    /** Picked once, so rows don't move around as things get watched. */
    let genres = $state.raw<GenrePick[]>([]);
</script>

<script lang="ts">
    import { onMount } from "svelte";
    import { Play } from "../../lib/icons";
    import PageLoading from "../../components/common/loading/PageLoading.svelte";
    import Stage from "../../components/tv/stage/Stage.svelte";
    import StageFailed from "../../components/tv/stage/StageFailed.svelte";
    import type { PopularTitleMeta } from "../../lib/library/types/popular_types";
    import { openTitlePage } from "../../lib/titles/actions";
    import { playFeatured } from "../../lib/tv/stage/actions";
    import { catalogs, genreLabel, ROWS_AHEAD, type GenreRow } from "../../lib/tv/stage/catalogFeed.svelte";
    import { cursorFor } from "../../lib/tv/stage/cursor.svelte";
    import { pickGenres } from "../../lib/tv/stage/homeGenres";
    import { titleItem, watchingItem } from "../../lib/tv/stage/items";
    import type { CardRow, FeaturedRow, StageRow } from "../../lib/tv/stage/types";

    const WATCHING_BATCH = 24;
    const NEAR_START = 20;
    const KINDS = { movie: "movies", series: "shows" };

    /** A row that loads once the remote gets near it has a source. */
    type Entry = { row: StageRow; source?: GenreRow };

    let watchingShown = $state(WATCHING_BATCH);

    function featuredRow(title: PopularTitleMeta): FeaturedRow {
        const item = titleItem(title);
        return {
            id: "featured",
            shape: "featured",
            item,
            buttons: [
                { key: "play", label: "Play", icon: Play, run: () => void playFeatured(item.title) },
                { key: "details", label: "Details", run: () => openTitlePage(item.title) },
            ],
        };
    }

    const posters = (id: string, title: string, titles: PopularTitleMeta[]): CardRow => ({
        id,
        title,
        shape: "poster",
        items: titles.map(titleItem),
    });

    const featured = $derived(feed.featured && featuredRow(feed.featured));
    const watching = $derived<CardRow>({
        id: "watching",
        title: "Jump back into it",
        shape: "wide",
        items: feed.watching.slice(0, watchingShown).map(watchingItem),
        onNearEnd: () => {
            if (watchingShown < feed.watching.length) watchingShown += WATCHING_BATCH;
        },
    });
    const recommended = $derived(posters("recommended", "Recommended for you", feed.recommendations));
    const fromAddons = $derived(feed.addonSections.map(({ id, title, titles }) => posters(`addon:${id}`, title, titles)));


    function fromCatalog(source: GenreRow, titles: PopularTitleMeta[]): Entry {
        const { type, genre } = source;
        const title = `${genre ? genreLabel(genre) : "Popular"} ${KINDS[type]}`;
        return { source, row: { ...posters(`${type}:${genre ?? "popular"}`, title, titles), onNearEnd: () => void source.loadMore() } };
    }

    /** The most popular titles top every genre they're in, so each is only kept in the first row it's near the start of. */
    function withoutRepeats(catalogRows: GenreRow[]): Entry[] {
        const seen = new Set<string>();
        return catalogRows.map((source) => {
            const titles = source.titles.filter((title) => !seen.has(title.imdb_id));
            for (const title of titles.slice(0, NEAR_START)) seen.add(title.imdb_id);
            return fromCatalog(source, titles);
        });
    }

    const catalogEntries = $derived(
        withoutRepeats([
            catalogs.movie.row(null),
            catalogs.series.row(null),
            ...genres.map(({ type, genre }) => catalogs[type].row(genre)),
        ]),
    );
    const entries = $derived<Entry[]>([
        ...(featured ? [{ row: featured }] : []),
        { row: watching },
        ...catalogEntries.slice(0, 2),
        ...[recommended, ...fromAddons].map((row) => ({ row })),
        ...catalogEntries.slice(2),
    ]);
    const isShown = ({ row }: Entry) => row.shape === "featured" || row.items.length > 0;
    const rows = $derived(entries.filter(isShown).map(({ row }) => row));
    const rowCount = $derived(entries.filter((entry) => isShown(entry) || (entry.source && !entry.source.failed)).length);
    const failed = $derived(feed.ready && catalogs.movie.row(null).failed);

    function reach(id: string) {
        const index = entries.findIndex(({ row }) => row.id === id);
        for (const { source } of entries.slice(0, index + 1 + ROWS_AHEAD)) source?.loadFirst();
    }

    function load() {
        void feed.load();
        catalogs.movie.row(null).loadFirst();
    }

    onMount(() => {
        catalogs.movie.row(null).loadFirst();
        return feed.start();
    });

    $effect(() => {
        if (feed.watchingLoaded && genres.length === 0) genres = pickGenres(feed.watching);
    });
</script>

{#if rows.length > 0 && feed.ready}
    <Stage {rows} {rowCount} cursor={cursorFor("home")} onReach={reach} onWatchingDropped={(imdbId) => feed.dropWatching(imdbId)} />
{:else if failed}
    <StageFailed onRetry={load} />
{:else}
    <PageLoading />
{/if}
