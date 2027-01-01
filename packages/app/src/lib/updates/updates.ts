import { sendNative } from "../android/bridge";
import { isAndroidPlatform, isDesktopPlatform } from "../shell/platform";
import { followAndroidUpdates } from "./android";
import { followDesktopUpdates } from "./desktop";

export function followUpdates() {
    if (isDesktopPlatform) return followDesktopUpdates();
    if (isAndroidPlatform) return followAndroidUpdates();
}

export function installUpdate() {
    if (isAndroidPlatform) sendNative({ type: "update.install" });
    else void window.electronAPI?.installUpdate?.();
}

export const allowUpdates = () => sendNative({ type: "update.allow" });

export const installLabel = isAndroidPlatform ? "Update now" : "Restart to update";
