/** What Raffi on a TV and the devices controlling it say to each other, through the sync service or directly. */

import type { Track } from "../../pages/player/types";

export type TvTitle = {
	imdbId: string;
	mediaType: "movie" | "series";
	name: string;
	/** Movies use season 0, episode 0. */
	season: number;
	episode: number;
};

export type ResumePoint = { time: number; duration: number };

export type TvCommand =
	| { type: "play"; title: TvTitle; resume: ResumePoint | null }
	| { type: "pause" }
	| { type: "resume" }
	| { type: "seek"; time: number }
	| { type: "next" }
	| { type: "stop" }
	| { type: "audio"; id: string }
	| { type: "subtitle"; id: string }
	| { type: "text"; value: string }
	| { type: "submit" };

export type TvPlayback = {
	/** `choosing` means the TV is waiting for someone to pick a source on it. */
	status: "starting" | "choosing" | "playing" | "failed";
	title: string;
	subtitle: string | null;
	artwork: string | null;
	paused: boolean;
	/** False while paused or buffering, when the position stands still. */
	advancing: boolean;
	position: number;
	duration: number;
	hasNext: boolean;
};

export type TvTrack = Pick<Track, "id" | "label" | "detail" | "selected" | "group" | "lang">;
export type TvTracks = { audio: TvTrack[]; subtitles: TvTrack[] };

/** The text field the TV's remote is on. A password field's value stays on the TV. */
export type TvTextField = { label: string; value: string };

export type TvState = {
	playback: TvPlayback | null;
	tracks: TvTracks | null;
	field: TvTextField | null;
};

export const EMPTY_TV_STATE: TvState = { playback: null, tracks: null, field: null };

/** Carries only the parts that changed. */
export type StateMessage = { type: "state"; state: Partial<TvState> };

/** Sent through the account's relay, so signed-in devices can skip it when they're on the same network. */
export type DirectOffer = { type: "direct"; address: string; key: string };

/** The conversation before a direct connection is trusted. */
export type TvGreeting =
	| { type: "challenge"; nonce: string }
	| { type: "code-shown"; publicKey: string }
	| { type: "wrong-code" }
	| { type: "refused" }
	| { type: "welcome" };

export type RemoteGreeting =
	/** Without a `remote`, the proof is for the key offered through the account. */
	| { type: "hello"; remote: string | null; proof: string }
	| { type: "pair"; remote: string; publicKey: string }
	| { type: "code"; proof: string };
