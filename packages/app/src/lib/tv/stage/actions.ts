import { loadWatchingItem, resumePoint } from "../../home/continueWatching";
import { getLibraryItem } from "../../db/db";
import { openTitlePage, playTitle } from "../../titles/actions";
import { isTile, type StageCard, type StageTitle } from "./types";

/** Starts the film, or the episode that's up next. */
export async function playFeatured(title: StageTitle) {
	const started = await getLibraryItem(title.imdbId);
	const watching = started && (await loadWatchingItem(started, undefined));
	const firstUp = title.type === "series" ? { season: 1, episode: 1 } : { season: 0, episode: 0 };
	playTitle(title, watching ? resumePoint(watching).episode : firstUp);
}

export function selectCard(card: StageCard) {
	if (isTile(card)) card.run();
	else if (card.watching) playTitle(card.title, card.watching);
	else openTitlePage(card.title);
}
