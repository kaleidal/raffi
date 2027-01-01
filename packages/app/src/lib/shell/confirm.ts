import { writable } from "svelte/store";

type Confirmation = { question: string; action: string; answer: (confirmed: boolean) => void };

/** The question on screen, drawn by the app's ConfirmDialog. */
export const confirmation = writable<Confirmation | null>(null);

/** Asks before something that can't be undone. `action` names the button that goes through with it. */
export const confirm = (question: string, action: string) =>
    new Promise<boolean>((resolve) =>
        confirmation.set({
            question,
            action,
            answer: (confirmed) => {
                confirmation.set(null);
                resolve(confirmed);
            },
        }),
    );
