import { resumePoint, type LoadedWatchingItem } from "../../home/continueWatching";
import { mapMetaToPopular } from "../../home/metaToTitle";
import { getPrimaryTrailerId } from "../../home/trailers";
import { smallBackdrop } from "../../library/artwork";
import type { PopularTitleMeta } from "../../library/types/popular_types";
import { readableRuntime } from "../../utils/time";
import type { StageItem } from "./types";

const joined = (facts: Array<string | false | null | undefined>) => facts.filter(Boolean).join(" · ");

export function titleItem(title: PopularTitleMeta): StageItem {
	return {
		key: `${title.type}:${title.imdb_id}`,
		name: title.name,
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
