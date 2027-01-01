import { updateDownloaded } from "./status";

const ARM_MS = 1500;

/** Previews the update prompt: Ctrl+Shift+T then Ctrl+Shift+U, or /test_update in the search bar. */
export function listenForTestUpdate() {
    let armedUntil = 0;

    const show = () =>
        updateDownloaded({
            version: "test-build",
            releaseDate: new Date().toISOString(),
            notes: "# Test update\n\n- In-app update modal\n- Settings update banner\n- Update badge on settings",
        });

    const handleKey = (event: KeyboardEvent) => {
        if (!event.ctrlKey || !event.shiftKey) return;
        const key = event.key.toLowerCase();
        if (key === "t") armedUntil = performance.now() + ARM_MS;
        if (key !== "u" || performance.now() > armedUntil) return;
        armedUntil = 0;
        show();
    };

    window.addEventListener("keydown", handleKey);
    window.addEventListener("raffi-test-update", show);
    return () => {
        window.removeEventListener("keydown", handleKey);
        window.removeEventListener("raffi-test-update", show);
    };
}
