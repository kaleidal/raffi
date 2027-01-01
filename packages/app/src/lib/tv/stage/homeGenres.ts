import type { LoadedWatchingItem } from "../../home/continueWatching";
import { BROWSE_GENRES, type BrowseType } from "../../library/browseCatalog";

export type GenrePick = { type: BrowseType; genre: string };

const COUNT = 8;

/** Fills in for someone who hasn't watched enough to go by. */
const STARTERS: GenrePick[] = [
	{ type: "movie", genre: "Action" },
	{ type: "series", genre: "Crime" },
	{ type: "movie", genre: "Comedy" },
	{ type: "series", genre: "Drama" },
	{ type: "movie", genre: "Sci-Fi" },
	{ type: "series", genre: "Comedy" },
	{ type: "movie", genre: "Thriller" },
	{ type: "series", genre: "Animation" },
];

/** The genres someone watches most. A title counts most towards the genre it lists first, as nearly everything lists Drama somewhere. */
export function pickGenres(watching: LoadedWatchingItem[]): GenrePick[] {
	const scores = new Map<string, { pick: GenrePick; score: number }>();
	for (const { meta } of watching) {
		const type = meta.type === "movie" ? "movie" : "series";
		const genres = (meta.genres ?? []).filter((genre) => BROWSE_GENRES[type].includes(genre));
		genres.forEach((genre, index) => {
			const key = `${type}:${genre}`;
			const entry = scores.get(key) ?? { pick: { type, genre }, score: 0 };
			entry.score += 1 / (index + 1);
			scores.set(key, entry);
		});
	}
	const favourites = [...scores.values()].sort((a, b) => b.score - a.score).map(({ pick }) => pick);
	const starters = STARTERS.filter(({ type, genre }) => !scores.has(`${type}:${genre}`));
	return [...favourites, ...starters].slice(0, COUNT);
}
