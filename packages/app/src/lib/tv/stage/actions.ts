import { streamsToReopen } from "../../../pages/meta/metaState";
import { loadWatchingItem, resumePoint } from "../../home/continueWatching";
import { getLibraryItem } from "../../db/db";
import { router } from "../../stores/router";
import { openTitle } from "../../tvLink/tv/nowPlaying";
import { isTile, type StageCard, type StageTitle } from "./types";

type Episode = { season: number; episode: number };

export const openTitlePage = ({ imdbId, type }: StageTitle) => router.navigate("meta", { imdbId, type });

/** Picks the best source and starts playing, from where the title was left. */
function playNow({ imdbId, type, name }: StageTitle, { season, episode }: Episode) {
	openTitle({ title: { imdbId, mediaType: type, name, season, episode }, resume: null });
}

/** Starts the film, or the episode that's up next. */
export async function playTitle(title: StageTitle) {
	const started = await getLibraryItem(title.imdbId);
	const watching = started && (await loadWatchingItem(started, undefined));
	const firstUp = title.type === "series" ? { season: 1, episode: 1 } : { season: 0, episode: 0 };
	playNow(title, watching ? resumePoint(watching).episode : firstUp);
}

export function chooseSource(title: StageTitle, { season, episode }: Episode) {
	streamsToReopen.set({ imdbId: title.imdbId, episode: { season, episode } });
	openTitlePage(title);
}

export function selectCard(card: StageCard) {
	if (isTile(card)) card.run();
	else if (card.watching) playNow(card.title, card.watching);
	else openTitlePage(card.title);
}
