const HOLD_MS = 550;

/** Tells a press of OK from holding it down. Until the button is let go, its repeats don't reach whatever a hold opened. */
export function watchHold({ canHold, onPress, onHold }: { canHold: () => boolean; onPress: () => void; onHold: () => void }) {
	let down = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	function release(event: KeyboardEvent) {
		if (event.key !== "Enter" || !down) return;
		down = false;
		if (timer === undefined) return;
		clearTimeout(timer);
		timer = undefined;
		onPress();
	}
	window.addEventListener("keyup", release, true);

	return {
		claim(event: KeyboardEvent) {
			if (event.key !== "Enter") return false;
			if (down) return true;
			if (!canHold()) return false;
			if (event.repeat) return true;
			down = true;
			timer = setTimeout(() => {
				timer = undefined;
				onHold();
			}, HOLD_MS);
			return true;
		},
		stop() {
			clearTimeout(timer);
			window.removeEventListener("keyup", release, true);
		},
	};
}
