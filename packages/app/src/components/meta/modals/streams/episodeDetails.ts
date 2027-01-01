import type { Episode, ShowResponse } from "../../../../lib/library/types/meta_types";
import type { ProgressMap } from "../../../../lib/library/types/progress";
import { timeLeft } from "../../../../lib/utils/time";
import { getProgress } from "../../../../pages/meta/progressLogic";

const relativeTimeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

const DIVISIONS: [amount: number, unit: Intl.RelativeTimeFormatUnit][] = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [7, "day"],
    [4.34524, "week"],
    [12, "month"],
    [Infinity, "year"],
];

/** "3 weeks ago", or nothing when the date can't be read. */
function releasedAgo(date: string | null | undefined) {
    const released = Date.parse(date ?? "");
    if (Number.isNaN(released)) return "";
    let amount = (released - Date.now()) / 1000;
    for (const [limit, unit] of DIVISIONS) {
        if (Math.abs(amount) < limit) return relativeTimeFormatter.format(Math.round(amount), unit);
        amount /= limit;
    }
    return "";
}

/** How far into an episode or film the viewer is, or else when it came out. */
export function watchStatus({ meta }: ShowResponse, episode: Episode | null, progressMap: ProgressMap) {
    const progress = getProgress(progressMap, episode ? `${episode.season}:${episode.episode}` : undefined);
    if (progress && !progress.watched && progress.time > 0 && progress.duration > 0) {
        return { progress: Math.min(1, progress.time / progress.duration), note: timeLeft(progress.duration - progress.time) };
    }
    return { progress: null, note: releasedAgo(episode ? (episode.released ?? episode.firstAired) : meta.released) };
}
