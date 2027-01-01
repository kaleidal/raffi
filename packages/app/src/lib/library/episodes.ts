import type { ShowResponse } from "./types/meta_types";

export const findEpisode = (metaData: ShowResponse | null, season: number | null, episode: number | null) =>
    metaData?.meta?.type === "series"
        ? (metaData.meta.videos?.find(
              (video) => video.season === season && (video.episode === episode || video.number === episode),
          ) ?? null)
        : null;

export const episodeCode = (season: number, episode: number) => `S${season} E${episode}`;

/** "S1 E4 · A Rock and a Farway", or null for anything that isn't an episode. */
export function episodeLine(metaData: ShowResponse | null, season: number | null, episode: number | null) {
    if (metaData?.meta?.type !== "series" || season == null || episode == null) return null;
    const name = findEpisode(metaData, season, episode)?.name;
    return [episodeCode(season, episode), name].filter(Boolean).join(" · ");
}
