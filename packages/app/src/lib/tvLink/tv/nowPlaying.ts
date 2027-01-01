import { derived, get, writable } from "svelte/store";
import { metaLoadError, showTorrentWarning, streamsPopupVisible } from "../../../pages/meta/metaState";
import { episodeCode } from "../../library/episodes";
import type { Track } from "../../../pages/player/types";
import { router } from "../../stores/router";
import type { ResumePoint, TvPlayback, TvTitle, TvTrack } from "../protocol";
import { setPlayback, setShared } from "./broadcast";

export type TvPlayer = {
	pause: () => void;
	resume: () => void;
	seek: (time: number) => void;
	next: () => void;
	stop: () => void;
	/** Saves progress and ends scrobbling, for when another title takes over. */
	finish: () => void;
	selectAudio: (track: Track) => void;
	selectSubtitle: (track: Track) => void;
};

/** Without `resume`, playback starts from the progress saved on this TV. */
export type PlayRequest = { title: TvTitle; resume: ResumePoint | null };

/** What another device or Home asked to play, until the title page picks it up. */
export const playRequest = writable<PlayRequest | null>(null);

/** The title on its way to the player, from the request until the player opens. */
const opening = writable<TvTitle | null>(null);
const playerState = writable<TvPlayback | null>(null);

let player: TvPlayer | null = null;
let audio: Track[] = [];
let subtitles: Track[] = [];

const needsChoice = derived(
	[streamsPopupVisible, showTorrentWarning, metaLoadError],
	([popup, warning, error]) => popup || warning || error !== null,
);

const playback = derived([playerState, opening, needsChoice], ([$player, $opening, $needsChoice]): TvPlayback | null => {
	if ($player) return $player;
	if (!$opening) return null;
	const { name, mediaType, season, episode } = $opening;
	return {
		status: $needsChoice ? "choosing" : "starting",
		title: name,
		subtitle: mediaType === "series" ? episodeCode(season, episode) : null,
		artwork: null,
		paused: false,
		advancing: false,
		position: 0,
		duration: 0,
		hasNext: false,
	};
});

/** Keeps other devices told what's on for as long as the TV can be controlled. */
export function shareNowPlaying() {
	const stopPlayback = playback.subscribe(setPlayback);
	const stopRouter = router.subscribe(({ page }) => {
		if (page !== "meta" && page !== "player") opening.set(null);
	});
	let choosing = false;
	const stopChoice = needsChoice.subscribe((needed) => {
		// A pick moves on to the player right away; still being on the title page means the choice was dismissed.
		if (choosing && !needed) {
			queueMicrotask(() => {
				if (get(router).page === "meta") opening.set(null);
			});
		}
		choosing = needed;
	});
	return () => {
		stopPlayback();
		stopRouter();
		stopChoice();
	};
}

export function openTitle(play: PlayRequest) {
	const { page } = get(router);
	player?.finish();
	playRequest.set(play);
	const { imdbId, mediaType, name } = play.title;
	router.navigate("meta", { imdbId, type: mediaType, name }, { replace: page === "player" || page === "live-player" });
	opening.set(play.title);
}

/** Stops what's on, or calls off a title that hasn't started yet by leaving its page. */
export function stopPlaying() {
	if (player) return player.stop();
	if (!get(opening)) return;
	opening.set(null);
	playRequest.set(null);
	if (!router.back()) router.navigate("home");
}

export function attachPlayer(next: TvPlayer) {
	player = next;
	opening.set(null);
	return () => {
		player = null;
		playerState.set(null);
		setShared("tracks", null);
	};
}

export const activePlayer = () => player;
export const reportPlayer = (state: TvPlayback) => playerState.set(state);

const isOff = (track: Track) => String(track.id) === "off";

/** Track ids can be addon addresses with keys in them, so other devices only get to see a track's place in the list. */
const withoutAddresses = (tracks: Track[]): TvTrack[] =>
	tracks.map((track, index) => ({
		id: isOff(track) ? "off" : String(index),
		label: track.label,
		detail: track.detail,
		selected: track.selected,
		group: track.group,
		lang: track.lang,
	}));

const findTrack = (tracks: Track[], id: string) => (id === "off" ? tracks.find(isOff) : tracks[Number(id)]);

export function reportTracks(nextAudio: Track[], nextSubtitles: Track[]) {
	audio = nextAudio;
	subtitles = nextSubtitles;
	setShared("tracks", { audio: withoutAddresses(audio), subtitles: withoutAddresses(subtitles) });
}

export function selectAudio(id: string) {
	const track = findTrack(audio, id);
	if (track) player?.selectAudio(track);
}

export function selectSubtitle(id: string) {
	const track = findTrack(subtitles, id);
	if (track) player?.selectSubtitle(track);
}
