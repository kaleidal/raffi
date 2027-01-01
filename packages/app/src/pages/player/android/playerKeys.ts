import { claimKeys } from "../../../lib/tv/navigation/keyClaims";
import type { NativePlayback } from "./nativePlayback";

const MEDIA_KEY_SEEK_SECONDS = 30;

export type PlayerKeyActions = {
	isListening: () => boolean;
	controlsShown: () => boolean;
	/** Starts the wait before the controls hide over again. */
	keepControls: () => void;
	showControls: () => void;
	showPlayButton: () => void;
	scrub: (rightward: boolean) => void;
	/** Acts on the prompt over the video, such as skipping the intro, and returns false when there is none. */
	takePrompt: () => boolean;
};

/** Handles the remote while a video plays. Returns what lets go of the keys again. */
export function claimPlayerKeys(playback: NativePlayback, actions: PlayerKeyActions) {
	function seekBy(seconds: number) {
		playback.seek(playback.current().position + seconds);
		actions.showControls();
	}

	const mediaKeys: Record<string, () => void> = {
		MediaPlayPause: playback.toggle,
		MediaPlay: playback.play,
		MediaPause: playback.pause,
		MediaFastForward: () => seekBy(MEDIA_KEY_SEEK_SECONDS),
		MediaRewind: () => seekBy(-MEDIA_KEY_SEEK_SECONDS),
	};

	function pressOk() {
		if (actions.takePrompt()) return;
		playback.toggle();
		actions.showPlayButton();
	}

	/** These only apply while the controls are hidden; once they show, the keys move between them. */
	const hiddenKeys: Record<string, () => void> = {
		ArrowLeft: () => actions.scrub(false),
		ArrowRight: () => actions.scrub(true),
		ArrowUp: actions.showPlayButton,
		ArrowDown: actions.showPlayButton,
		Enter: pressOk,
	};

	return claimKeys((event) => {
		if (!actions.isListening()) return false;
		const shown = actions.controlsShown();
		const act = mediaKeys[event.key] ?? (shown ? undefined : hiddenKeys[event.key]);
		act?.();
		if (!act && shown) actions.keepControls();
		return Boolean(act);
	});
}
