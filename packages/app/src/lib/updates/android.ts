import { onNative, sendNative } from "../android/bridge";
import { updateDownloading, updateFound, updateStatus, type ReleaseInfo } from "./status";

type Ready = { allowed: boolean; silent: boolean };

export function followAndroidUpdates() {
    const stops = [
        onNative<ReleaseInfo>("update.available", updateFound),
        onNative<{ percent: number }>("update.progress", ({ percent }) => updateDownloading(percent)),
        onNative<Ready>("update.ready", ({ allowed, silent }) =>
            updateStatus.update((state) => ({
                ...state,
                downloaded: true,
                downloadProgress: 100,
                needsPermission: !allowed,
                installsItself: allowed && silent,
            })),
        ),
    ];
    sendNative({ type: "update.check" });
    return () => stops.forEach((stop) => stop());
}
