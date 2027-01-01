import { onDestroy } from "svelte";
import type { ShowResponse } from "../../../../lib/library/types/meta_types";
import type { Problem } from "./PlayerProblem.svelte";

export type LoadingScreenState = {
    readonly loading: boolean;
    readonly onClose: () => void;
    readonly metaData: ShowResponse | null;
    readonly season: number | null;
    readonly episode: number | null;
    readonly stage?: string;
    readonly details?: string;
    /** How much of the title's logo is filled in, or null while there's no telling. */
    readonly progress?: number | null;
    /** The picture playback stopped on, shown instead of the title while it picks up again. */
    readonly frame?: string | null;
    /** What keeps the video from playing, with the ways out of it. */
    readonly problem?: Problem | null;
};

const HIDDEN: LoadingScreenState = { loading: false, onClose: () => {}, metaData: null, season: null, episode: null };

let current = $state.raw(HIDDEN);
/** The same as `current`, which still reads as its old value to a page that is being closed. */
let owner = HIDDEN;

function putInCharge(state: LoadingScreenState) {
    owner = state;
    current = state;
}

export const loadingScreen = {
    get current() {
        return current;
    },
};

/**
 * Puts a page in charge of the loading screen for as long as it's open. The title page and the
 * player share one, so it stays up without a break while one makes way for the other.
 */
export function useLoadingScreen(state: LoadingScreenState) {
    putInCharge(state);
    onDestroy(() => {
        if (owner === state) putInCharge(HIDDEN);
    });
}
