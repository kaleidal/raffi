import { writable } from "svelte/store";

export type UpdateStatus = {
    available: boolean;
    downloaded: boolean;
    downloadProgress: number | null;
    version: string | null;
    notes: string;
    releaseDate: string | null;
    /** Android won't let Raffi install anything until this has been allowed once. */
    needsPermission: boolean;
    /** The update installs by itself once Raffi is closed, so there's nothing to ask. */
    installsItself: boolean;
};

export const updateStatus = writable<UpdateStatus>({
    available: false,
    downloaded: false,
    downloadProgress: null,
    version: null,
    notes: "",
    releaseDate: null,
    needsPermission: false,
    installsItself: false,
});

export type ReleaseInfo = { version?: string | null; notes?: string; releaseDate?: string | null };

const describe = (info: ReleaseInfo) => ({
    version: info.version ?? null,
    notes: info.notes ?? "",
    releaseDate: info.releaseDate ?? null,
});

export const updateFound = (info: ReleaseInfo) =>
    updateStatus.update((state) => ({ ...state, available: true, downloaded: false, downloadProgress: 0, ...describe(info) }));

export const updateDownloading = (percent: number | null) =>
    updateStatus.update((state) => ({ ...state, available: true, downloadProgress: percent }));

export const updateDownloaded = (info: ReleaseInfo) =>
    updateStatus.update((state) => ({ ...state, available: true, downloaded: true, downloadProgress: 100, ...describe(info) }));
