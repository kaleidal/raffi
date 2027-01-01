import { activeLayer } from "../android/layers";
import { openMenu } from "./menu/menu";
import { startFocusRing } from "./navigation/focusRing";
import { focusWhenReady, startSpatialNavigation } from "./navigation/spatialNavigation";

/** Arrow keys move focus between items, and a ring shows where it is. */
export function startRemoteNavigation() {
	startSpatialNavigation(openMenu);
	startFocusRing();
}

/** Gives a page that has just been shown something focused to start from. */
export const focusPage = () => focusWhenReady(activeLayer());
