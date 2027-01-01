import { updateDownloaded, updateDownloading, updateFound } from "./status";

export function followDesktopUpdates() {
    const api = window.electronAPI!;
    const stops = [
        api.onUpdateAvailable!(updateFound),
        api.onUpdateDownloadProgress!(({ percent }) => updateDownloading(percent)),
        api.onUpdateDownloaded!(updateDownloaded),
    ];
    return () => stops.forEach((stop) => stop());
}
