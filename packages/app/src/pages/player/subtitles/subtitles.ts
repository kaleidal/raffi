// Subtitle handling and parsing
import { getAddons } from "../../../lib/db/db";
import { offersResource } from "../../../lib/library/addons/addonManifest";
import type { ShowResponse } from "../../../lib/library/types/meta_types";
import { embeddedSubtitlesFor } from "../../../lib/media/probe/streamInput";
import type { Track } from "../types";

let currentSubtitleAbort: AbortController | null = null;
const uploadedSubtitleUrls = new Set<string>();

const MAX_UPLOADED_SUBTITLE_BYTES = 10 * 1024 * 1024;

const SUBTITLE_DELAY_STORAGE_KEY = "raffi.subtitleDelaySeconds";

let subtitleDelaySeconds = (() => {
    try {
        const raw = localStorage.getItem(SUBTITLE_DELAY_STORAGE_KEY);
        if (raw == null) return 0;
        const n = Number(raw);
        return Number.isFinite(n) ? n : 0;
    } catch {
        return 0;
    }
})();

export function getSubtitleDelaySeconds() {
    return subtitleDelaySeconds;
}

export function setSubtitleDelaySeconds(seconds: number) {
    subtitleDelaySeconds = Number.isFinite(seconds) ? seconds : 0;
    try {
        localStorage.setItem(
            SUBTITLE_DELAY_STORAGE_KEY,
            String(subtitleDelaySeconds),
        );
    } catch {
        // ignore
    }
}

export async function createUploadedSubtitleTrack(file: File): Promise<Track> {
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "srt" && extension !== "vtt") {
        throw new Error("Choose an SRT or VTT subtitle file.");
    }
    if (file.size > MAX_UPLOADED_SUBTITLE_BYTES) {
        throw new Error("Subtitle files must be smaller than 10 MB.");
    }

    const contents = await file.text();
    if (!contents.trim() || !contents.includes("-->")) {
        throw new Error("This file does not contain valid subtitle cues.");
    }

    const url = URL.createObjectURL(file);
    uploadedSubtitleUrls.add(url);

    return {
        id: `uploaded:${crypto.randomUUID()}`,
        label: file.name,
        selected: false,
        group: "Local",
        lang: "und",
        url,
        isLocal: true,
    };
}

export function releaseUploadedSubtitleUrls() {
    currentSubtitleAbort?.abort();
    currentSubtitleAbort = null;
    for (const url of uploadedSubtitleUrls) {
        URL.revokeObjectURL(url);
    }
    uploadedSubtitleUrls.clear();
}

/** "HH:MM:SS.mmm" or "MM:SS.mmm", with the comma SRT files have before the milliseconds. */
function parseCueTime(text: string): number | null {
    const parts = text.replace(",", ".").split(":").map(parseFloat);
    if (parts.length < 2 || parts.length > 3) return null;
    return parts.reduce((seconds, part) => seconds * 60 + part, 0);
}

function toPlainCueText(text: string): string {
    if (typeof DOMParser !== "undefined") {
        const doc = new DOMParser().parseFromString(
            `<body>${text}</body>`,
            "text/html",
        );
        return doc.body.textContent || "";
    }

    return text.replace(/[<>]/g, "");
}

function addTimedCue(track: TextTrack, start: number, end: number, text: string) {
    const adjustedStart = start + subtitleDelaySeconds;
    const adjustedEnd = end + subtitleDelaySeconds;
    if (adjustedEnd < 0) return;
    try {
        const cue = new VTTCue(
            adjustedStart,
            adjustedEnd,
            toPlainCueText(text).replace(/\u00A0/g, " "),
        );
        track.addCue(cue);
    } catch (e) {
        console.warn("Failed to add subtitle cue:", e);
    }
}

function addCueBlock(track: TextTrack, block: string) {
    const lines = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    const timingLine = lines.findIndex((line) => line.includes("-->"));
    if (timingLine === -1) return;

    const [start, end] = lines[timingLine].split("-->").map((time) => parseCueTime(time.trim().split(/\s/)[0]));
    if (start === null || end === null) return;
    addTimedCue(track, start, end, lines.slice(timingLine + 1).join("\n"));
}

export async function handleSubtitleSelect(track: Track, videoElem: HTMLVideoElement | null) {
    if (currentSubtitleAbort) {
        currentSubtitleAbort.abort();
        currentSubtitleAbort = null;
    }

    const video = videoElem;
    if (!video) return;

    const existingTracks = video.querySelectorAll("track");
    existingTracks.forEach((t) => t.remove());

    for (let i = 0; i < video.textTracks.length; i++) {
        const t = video.textTracks[i];
        t.mode = "disabled";
    }

    if (track.id !== "off" && track.url) {
        currentSubtitleAbort = new AbortController();

        const textTrack = video.addTextTrack(
            "subtitles",
            track.label,
            track.lang || "en",
        );
        textTrack.mode = "hidden";

        try {
            if (track.isEmbedded) {
                const subtitles = embeddedSubtitlesFor(track.url);
                const number = track.embeddedTrack;
                if (!subtitles || number == null) return;
                const addCue = (cue: { start: number; end: number; text: string }) =>
                    addTimedCue(textTrack, cue.start, cue.end, cue.text);
                subtitles.cuesFor(number).forEach(addCue);
                currentSubtitleAbort.signal.addEventListener(
                    "abort",
                    subtitles.subscribe(number, addCue),
                    { once: true },
                );
                return;
            }

            const response = await fetch(track.url, { signal: currentSubtitleAbort.signal });
            if (!response.body) throw new Error("No response body");

            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            let buffer = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                buffer += chunk;

                const normalized = buffer
                    .replace(/\r\n/g, "\n")
                    .replace(/\r/g, "\n");
                const parts = normalized.split(/\n\n+/);

                buffer = parts.pop() || "";

                if (buffer.length > 5000) {
                    console.warn("Subtitle buffer too large, flushing...");
                    parts.push(buffer);
                    buffer = "";
                }

                for (const part of parts) {
                    addCueBlock(textTrack, part);
                }
            }
            if (buffer.trim()) {
                addCueBlock(textTrack, buffer);
            }
        } catch (err: any) {
            if (err.name !== "AbortError") {
                console.error("Subtitle stream error:", err);
            }
        }
    }
}

export async function fetchAddonSubtitles(
    metaData: ShowResponse | null,
    season: number | null,
    episode: number | null
): Promise<Track[]> {
    if (!metaData) return [];

    try {
        const addons = await getAddons();
        const subtitleAddons = addons.filter((addon) => offersResource(addon.manifest, "subtitles"));

        let type = metaData.meta.type;
        let id = metaData.meta.imdb_id;

        if (type === "series" && season && episode) {
            id = `${id}:${season}:${episode}`;
        }

        const newTracks: Track[] = [];
        for (const addon of subtitleAddons) {
            const url = `${addon.transport_url}/subtitles/${type}/${id}.json`;

            try {
                const res = await fetch(url);
                if (!res.ok) continue;
                const data = await res.json();

                if (data.subtitles && Array.isArray(data.subtitles)) {
                    const addonTracks = data.subtitles.map((s: any) => ({
                        id: s.id || s.url,
                        label: addon.manifest.name || "Addon",
                        lang: s.lang,
                        url: s.url,
                        selected: false,
                        isAddon: true,
                        group: "Addon",
                    }));

                    newTracks.push(...addonTracks);
                }
            } catch (err) {
                console.warn(
                    "Failed to fetch subtitles from addon:",
                    addon.transport_url,
                    err,
                );
            }
        }
        return newTracks;
    } catch (err) {
        console.error("Failed to load addons:", err);
        return [];
    }
}
