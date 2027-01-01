import { uniqueTitles } from "../../home/homeRows";
import { BROWSE_GENRES, fetchBrowsePage, type BrowseType } from "../../library/browseCatalog";
import type { PopularTitleMeta } from "../../library/types/popular_types";

/** How many rows below the selection are kept loaded. */
export const ROWS_AHEAD = 3;

const LABELS: Record<string, string> = { "Sci-Fi": "Science fiction", "Reality-TV": "Reality" };

export const genreLabel = (genre: string) => LABELS[genre] ?? genre;

export class GenreRow {
	titles = $state.raw<PopularTitleMeta[]>([]);
	failed = $state(false);
	private loading = false;
	private exhausted = false;

	constructor(
		readonly type: BrowseType,
		readonly genre: string | null,
	) {}

	loadFirst() {
		if (this.titles.length === 0) void this.loadMore();
	}

	async loadMore() {
		if (this.loading || this.exhausted) return;
		this.loading = true;
		this.failed = false;
		try {
			const page = await fetchBrowsePage(this.type, this.genre, this.titles.length);
			const titles = uniqueTitles([...this.titles, ...page]);
			this.exhausted = titles.length === this.titles.length;
			this.titles = titles;
		} catch (error) {
			console.error("Failed to load titles", error);
			this.failed = true;
		} finally {
			this.loading = false;
		}
	}
}

/** What's popular, then a row for every genre, each loaded as the remote gets near it. */
class CatalogFeed {
	readonly rows: GenreRow[];

	constructor(type: BrowseType) {
		this.rows = [null, ...BROWSE_GENRES[type]].map((genre) => new GenreRow(type, genre));
	}

	/** Loads the row with this genre and the few below it. */
	reach(genre: string | null) {
		const index = this.rows.findIndex((row) => row.genre === genre);
		for (const row of this.rows.slice(0, index + 1 + ROWS_AHEAD)) row.loadFirst();
	}

	row(genre: string | null) {
		return this.rows.find((row) => row.genre === genre)!;
	}
}

/** Shared by Home, Movies and Shows, so a row loaded on one is already there on the others. */
export const catalogs = { movie: new CatalogFeed("movie"), series: new CatalogFeed("series") };
