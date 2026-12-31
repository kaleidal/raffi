/** How long a press keeps the page busy: the scroll and focus animations it starts are over by then. */
const PRESS_SETTLES_MS = 450;

let lastPress = -Infinity;

window.addEventListener("keydown", () => (lastPress = performance.now()), { capture: true, passive: true });

/** True while the page is still moving after a press on the remote, when TVs have no drawing power to spare. */
export const isRemoteBusy = () => performance.now() - lastPress < PRESS_SETTLES_MS;
