import { streamsToReopen } from "../../pages/meta/metaState";
import { router } from "../stores/router";
import { openTitle } from "../tvLink/tv/nowPlaying";

export type TitleRef = { imdbId: string; type: "movie" | "series"; name: string };
type Episode = { season: number; episode: number };

export const openTitlePage = ({ imdbId, type }: TitleRef) => router.navigate("meta", { imdbId, type });

/** Starts the best source from where the title was left, or asks which one when one-click play is off. */
export function playTitle({ imdbId, type, name }: TitleRef, { season, episode }: Episode) {
	openTitle({ title: { imdbId, mediaType: type, name, season, episode }, resume: null });
}

export function chooseSource(title: TitleRef, { season, episode }: Episode) {
	streamsToReopen.set({ imdbId: title.imdbId, episode: { season, episode } });
	openTitlePage(title);
}
