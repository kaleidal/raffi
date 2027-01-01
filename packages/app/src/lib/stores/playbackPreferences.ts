import { writable } from "svelte/store";

const ONE_CLICK_PLAY_KEY = "raffi_one_click_play";
const AUTO_SKIP_INTROS_KEY = "raffi_auto_skip_intros";
const MINI_PLAYER_ON_MINIMIZE_KEY = "raffi_mini_player_on_minimize";
const TV_CONTROL_KEY = "raffi_tv_control";

const readStoredBoolean = (key: string, fallback = false) => {
    try {
        const value = localStorage.getItem(key);
        if (value == null) return fallback;
        return value === "true";
    } catch {
        return fallback;
    }
};

const createBooleanPreference = (key: string, fallback = false) => {
    const store = writable(readStoredBoolean(key, fallback));
    store.subscribe((value) => {
        try {
            localStorage.setItem(key, value ? "true" : "false");
        } catch {
            // ignore persistence errors
        }
    });
    return store;
};

/** Whether playing a title starts its best source right away, rather than asking which one. */
export const oneClickPlay = createBooleanPreference(ONE_CLICK_PLAY_KEY, true);
export const autoSkipIntros = createBooleanPreference(AUTO_SKIP_INTROS_KEY, false);
export const miniPlayerOnMinimize = createBooleanPreference(MINI_PLAYER_ON_MINIMIZE_KEY, true);
/** On a TV, whether Raffi on other devices may play and search on it. */
export const tvControlAllowed = createBooleanPreference(TV_CONTROL_KEY, true);
