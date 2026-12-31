import { get, writable } from "svelte/store";
import type { ResumePoint, TvTitle } from "../protocol";
import { controlTv, currentTv, sendToTv, tvs } from "./tvs";

export const tvPanelOpen = writable(false);

/** Set while someone is choosing, and maybe pairing, a TV; called with its id, or null when they back out. */
export const tvChoice = writable<((id: string | null) => void) | null>(null);

async function askForTv() {
	// A player in full screen on the web covers everything outside it, the picker included.
	if (document.fullscreenElement) await document.exitFullscreen();
	return new Promise<string | null>((resolve) => {
		get(tvChoice)?.(null);
		tvChoice.set((id) => {
			tvChoice.set(null);
			resolve(id);
		});
	});
}

/** Plays a title on the TV, asking which one when that isn't clear. Resolves to whether it was sent. */
export async function playOnTv(title: TvTitle, resume: ResumePoint | null) {
	const [first, ...others] = get(tvs);
	const id = first?.paired && !others.length ? first.id : await askForTv();
	if (!id) return false;
	controlTv(id);
	sendToTv(id, { type: "play", title, resume });
	tvPanelOpen.set(true);
	return true;
}

export async function switchTv() {
	const id = await askForTv();
	if (id) controlTv(id);
	return id !== null;
}

/** Opens the panel for controlling the TV, after pairing if none has been yet. */
export async function toggleTvPanel() {
	if (get(tvPanelOpen)) tvPanelOpen.set(false);
	else if (get(currentTv) || (await switchTv())) tvPanelOpen.set(true);
}
