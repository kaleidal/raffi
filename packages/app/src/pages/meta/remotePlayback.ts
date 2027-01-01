import { get } from "svelte/store";
import type { ProgressItem, SeriesProgress } from "../../lib/library/types/progress";
import { playOnTv } from "../../lib/tvLink/remote/playOnTv";
import type { PlayRequest } from "../../lib/tvLink/tv/nowPlaying";
import { metaData, progressMap } from "./metaState";
import { getProgress } from "./progressLogic";
import { playBestStream } from "./streamLogic";

type EpisodePick = { season: number; episode: number };

const progressKey = ({ season, episode }: EpisodePick) => `${season}:${episode}`;

/** Sends a title to the TV, to carry on from where it was left on this device. */
export function playOnTvFromHere(pick: EpisodePick, imdbId: string) {
    const { type, name } = get(metaData)!.meta;
    const mediaType = type === "series" ? "series" : "movie";
    const progress = getProgress(get(progressMap), mediaType === "series" ? progressKey(pick) : undefined);
    const resume = progress?.time && !progress.watched ? { time: progress.time, duration: progress.duration } : null;
    return playOnTv({ imdbId, mediaType, name, season: pick.season, episode: pick.episode }, resume);
}

/** Plays what was asked for on this TV. When another device sent it, that picks up where it was there rather than here. */
export function startPlayRequest({ title, resume }: PlayRequest) {
    const { imdbId, mediaType, season, episode } = title;
    if (resume) {
        const progress: ProgressItem = { ...resume, watched: false, updatedAt: Date.now() };
        progressMap.update((map) =>
            mediaType === "series" ? { ...(map as SeriesProgress), [progressKey(title)]: progress } : progress,
        );
    }
    void playBestStream({ season, episode }, imdbId);
}
