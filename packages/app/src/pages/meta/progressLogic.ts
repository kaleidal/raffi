import { get } from "svelte/store";
import { updateLibraryProgress } from "../../lib/db/db";
import { metaData, progressMap, selectedEpisode } from "./metaState";
import type { EpisodeRef } from "./types";

import type { ProgressMap, ProgressItem, SeriesProgress } from "../../lib/library/types/progress";
import type { Episode } from "../../lib/library/types/meta_types";

let lastUpdate = 0;
let lastProgressMapWrite = 0;
const PROGRESS_CLOUD_SYNC_DELAY_MS = 90_000;
const PROGRESS_MAP_UI_THROTTLE_MS = 2000;

const isEpisodeReleased = (episode: Episode): boolean => {
    if (!episode.released) return true;
    const releasedAt = new Date(episode.released).getTime();
    if (Number.isNaN(releasedAt)) return true;
    return releasedAt <= Date.now();
};

const isSeriesCompleted = (
    progress: ProgressMap,
    videos: Episode[] = [],
): boolean => {
    if (!progress) return false;
    const releasedEpisodes = videos.filter(
        (video) => video && video.season > 0 && video.episode > 0 && isEpisodeReleased(video),
    );
    if (releasedEpisodes.length === 0) return false;

    const map = progress as SeriesProgress;
    return releasedEpisodes.every((episode) => {
        const key = `${episode.season}:${episode.episode}`;
        return Boolean(map[key]?.watched);
    });
};

const isMovieCompleted = (progress: ProgressMap): boolean => {
    if (!progress) return false;
    const movieProgress = progress as ProgressItem;
    return Boolean(movieProgress.watched);
};

const determineCompletion = (
    type: string,
    progress: ProgressMap,
    videos: Episode[] = [],
): boolean => {
    if (type === "movie") {
        return isMovieCompleted(progress);
    }
    return isSeriesCompleted(progress, videos);
};

export const getProgress = (map: ProgressMap, key?: string): ProgressItem | undefined => {
    if (!map) return undefined;
    if (key) {
        return (map as SeriesProgress)[key];
    }
    return map as ProgressItem;
};

export const handleProgress = async (time: number, duration: number, imdbID: string, playerHasStarted: boolean) => {
    const episode = get(selectedEpisode);
    if (!episode || !imdbID) return;
    if (!playerHasStarted) return;
    if (duration < 60) return;

    const isWatched = time > duration * 0.9;
    const data = get(metaData);
    if (!data) return;

    const now = Date.now();
    const type = data.meta.type;
    let currentMap = get(progressMap);
    let existingProgress: ProgressItem | undefined;
    const progress: ProgressItem = {
        time,
        duration,
        watched: isWatched,
        updatedAt: now,
    };

    if (type === "movie") {
        existingProgress = currentMap as ProgressItem;
        currentMap = progress;
    } else {
        const key = `${episode.season}:${episode.episode}`;
        const seriesMap = currentMap as SeriesProgress;
        existingProgress = seriesMap[key];
        currentMap = { ...seriesMap, [key]: progress };
    }

    const watchedStateChanged = Boolean(existingProgress?.watched) !== isWatched;
    if (
        isWatched
        || watchedStateChanged
        || now - lastProgressMapWrite >= PROGRESS_MAP_UI_THROTTLE_MS
    ) {
        lastProgressMapWrite = now;
        progressMap.set(currentMap);
    }

    if (now - lastUpdate > 5000 || isWatched || watchedStateChanged) {
        lastUpdate = now;
        if (lastProgressMapWrite !== now) {
            lastProgressMapWrite = now;
            progressMap.set(currentMap);
        }
        const completed = determineCompletion(type, currentMap, data.meta.videos);
        await updateLibraryProgress(
            imdbID,
            currentMap,
            type,
            completed,
            undefined,
            {
                syncDelayMs: isWatched || watchedStateChanged
                    ? undefined
                    : PROGRESS_CLOUD_SYNC_DELAY_MS,
            },
        );
    }
};

async function saveEpisodes(imdbId: string, episodes: EpisodeRef[], watched: boolean) {
    const data = get(metaData);
    if (!data) return;
    const progress = { ...(get(progressMap) as SeriesProgress) };
    const updatedAt = Date.now();
    for (const { season, episode } of episodes) {
        const key = `${season}:${episode}`;
        const duration = progress[key]?.duration ?? 0;
        progress[key] = { time: watched ? duration : 0, duration, watched, updatedAt };
    }
    progressMap.set(progress);
    const { type, videos } = data.meta;
    await updateLibraryProgress(imdbId, progress, type, determineCompletion(type, progress, videos));
}

export const markEpisode = (imdbId: string, episode: EpisodeRef, watched: boolean) => saveEpisodes(imdbId, [episode], watched);

export const markSeason = (imdbId: string, season: number, watched: boolean) =>
    saveEpisodes(imdbId, get(metaData)?.meta.videos.filter((video) => video.season === season) ?? [], watched);
