import { get, writable } from "svelte/store";
import { router, type Route } from "../../stores/router";
import { cursorFor, isStagePage } from "../stage/cursor.svelte";

const MENU_PAGES = new Set<Route>(["search", "home", "movies", "shows", "lists", "live"]);

export const hasMenu = (page: Route) => MENU_PAGES.has(page);

export const menuOpen = writable(false);

export function openMenu() {
	if (hasMenu(get(router).page)) menuOpen.set(true);
}

/** Pages in the menu sit side by side, so Back from any of them leads to Home. */
export function openTab(page: Route) {
	if (isStagePage(page)) cursorFor(page).reset();
	if (page === "home") router.reset();
	else router.navigate(page, {}, { replace: get(router).page !== "home" });
}
