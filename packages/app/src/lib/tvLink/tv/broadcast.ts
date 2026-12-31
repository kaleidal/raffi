import { EMPTY_TV_STATE, type StateMessage, type TvPlayback, type TvState } from "../protocol";

type Listener = (message: StateMessage) => void;

/** Remotes move the seek bar along by themselves, so a position is only news once theirs is this far off. */
const DRIFT_SECONDS = 1.5;

const listeners = new Set<Listener>();
let state: TvState = EMPTY_TV_STATE;
let positionSentAt = 0;
let sentPosition = 0;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function keepsPace(last: TvPlayback, next: TvPlayback) {
	const elapsed = last.advancing ? (performance.now() - positionSentAt) / 1000 : 0;
	return Math.abs(next.position - (sentPosition + elapsed)) < DRIFT_SECONDS;
}

function markPosition() {
	positionSentAt = performance.now();
	sentPosition = state.playback?.position ?? 0;
}

function announce(changes: Partial<TvState>) {
	for (const listener of listeners) listener({ type: "state", state: changes });
}

export function setPlayback(next: TvPlayback | null) {
	const last = state.playback;
	state = { ...state, playback: next };
	if (last && next && same({ ...last, position: 0 }, { ...next, position: 0 }) && keepsPace(last, next)) return;
	if (!last && !next) return;
	markPosition();
	announce({ playback: next });
}

export function setShared<Key extends "tracks" | "field">(key: Key, value: TvState[Key]) {
	if (same(state[key], value)) return;
	state = { ...state, [key]: value };
	announce({ [key]: value });
}

/** What the TV is doing right now, for a device that just arrived. */
export const wholeState = (): StateMessage => ({ type: "state", state });

export function onStateChange(listener: Listener) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}
