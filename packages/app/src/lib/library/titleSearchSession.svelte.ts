import { parsePlayableLink } from "../streams/playableLink";
import { mergeSearchRows, searchAddonTitlesSplit, searchTitlesSplit, type SplitSearchResults } from "./titleSearch";

const SEARCH_DELAY_MS = 500;
const NO_RESULTS: SplitSearchResults = { movies: [], series: [] };

/** What's being searched for and what it found: Cinemeta's titles first, joined by the addons' once they answer. */
export class TitleSearch {
    query = $state("");
    results = $state.raw<SplitSearchResults>(NO_RESULTS);
    loading = $state(false);

    private timer: ReturnType<typeof setTimeout> | undefined;

    search(query: string) {
        this.query = query;
        clearTimeout(this.timer);
        const trimmed = query.trim();
        if (!trimmed) this.results = NO_RESULTS;
        this.loading = Boolean(trimmed) && !trimmed.startsWith("/") && !parsePlayableLink(query);
        if (this.loading) this.timer = setTimeout(() => void this.run(trimmed), SEARCH_DELAY_MS);
    }

    private async run(query: string) {
        const isStale = () => this.query.trim() !== query;
        const results = await searchTitlesSplit(query);
        if (isStale()) return;
        this.results = results;
        this.loading = false;

        const fromAddons = await searchAddonTitlesSplit(query);
        if (isStale()) return;
        const movies = mergeSearchRows(results.movies, fromAddons.movies);
        const series = mergeSearchRows(results.series, fromAddons.series);
        if (movies.length > results.movies.length || series.length > results.series.length) this.results = { movies, series };
    }
}
