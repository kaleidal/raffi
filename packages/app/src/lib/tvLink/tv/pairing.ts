import { writable } from "svelte/store";
import { randomCode } from "../secrets";

const CODE_LIFETIME_MS = 3 * 60_000;
const MAX_ATTEMPTS = 5;

/** The code on the TV's screen while another device is connecting. */
export const pairingCode = writable<string | null>(null);

let endCurrent: (() => void) | null = null;

/** Puts a code on screen for one device at a time; `onEnd` runs once it's gone, whatever the reason. */
export function showPairingCode(onEnd: () => void) {
	if (endCurrent) return null;
	const code = randomCode();
	let attemptsLeft = MAX_ATTEMPTS;

	const end = () => {
		if (endCurrent !== end) return;
		clearTimeout(expiry);
		endCurrent = null;
		pairingCode.set(null);
		onEnd();
	};
	const expiry = setTimeout(end, CODE_LIFETIME_MS);
	endCurrent = end;
	pairingCode.set(code);

	return {
		code,
		end,
		/** Counts a wrong guess, and takes the code away after too many. */
		miss() {
			attemptsLeft -= 1;
			if (!attemptsLeft) end();
		},
	};
}

export const dismissPairing = () => endCurrent?.();
