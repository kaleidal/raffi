/** Runs `start` while the page is on screen and what it returns once the page has been hidden for `graceMs`. */
export function whileVisible(start: () => () => void, graceMs = 0) {
	let stop: (() => void) | null = null;
	let hiding: ReturnType<typeof setTimeout> | undefined;

	function halt() {
		stop?.();
		stop = null;
	}

	function update() {
		clearTimeout(hiding);
		if (document.visibilityState === "visible") stop ??= start();
		else if (graceMs) hiding = setTimeout(halt, graceMs);
		else halt();
	}

	update();
	document.addEventListener("visibilitychange", update);

	return () => {
		document.removeEventListener("visibilitychange", update);
		clearTimeout(hiding);
		halt();
	};
}
