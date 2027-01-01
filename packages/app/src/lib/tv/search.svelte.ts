import { TitleSearch } from "../library/titleSearchSession.svelte";

/** Outlives the Search page, so what was typed and found is still there after opening a title, and a phone can type before the page is up. */
export const tvSearch = new TitleSearch();
