import { resumePoint, type LoadedWatchingItem } from "../../home/continueWatching";
import { mapMetaToPopular } from "../../home/metaToTitle";
import { getPrimaryTrailerId } from "../../home/trailers";
import { smallBackdrop } from "../../library/artwork";
import type { PopularTitleMeta } from "../../library/types/popular_types";
import type { StageItem } from "./types";

const joined = (facts: Array<string | false | null | undefined>) => facts.filter(Boolean).join(" · ");

/** "152 min" reads better as "2h 32m" from the couch. */
function readableRuntime(runtime: string | undefined) {
	const minutes = Number(runtime?.match(/^(\d+) ?min$/)?.[1]);
	if (!minutes || minutes < 60) return runtime;
	return minutes % 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes / 60}h`;
}

export function titleItem(title: PopularTitleMeta): StageItem {
	return {
		key: `${title.type}:${title.imdb_id}`,
		title: { imdbId: title.imdb_id, type: title.type, name: title.name, trailerId: getPrimaryTrailerId(title) },
		logo: title.logo ?? null,
		background: title.background ?? null,
		description: title.description ?? "",
		facts: joined([
			title.releaseInfo ?? title.year,
			readableRuntime(title.runtime),
			(title.genres ?? title.genre)?.slice(0, 2).join(", "),
			title.imdbRating && `${title.imdbRating} IMDb`,
		]),
		image: title.poster ?? null,
		watching: null,
	};
}

export function watchingItem(watching: LoadedWatchingItem): StageItem {
	const item = titleItem(mapMetaToPopular(watching.meta));
	const point = resumePoint(watching);
	return {
		...item,
		facts: joined([point.code, point.episodeName, point.timeLeft]) || item.facts,
		image: (point.image && smallBackdrop(point.image)) || item.image,
		watching: { ...point.episode, progress: point.progress },
	};
}
