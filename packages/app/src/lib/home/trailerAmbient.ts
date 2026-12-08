import { setRestingAmbient } from "./ambient";

const SAMPLE_INTERVAL_MS = 100;
/** The part of the hero that's opaque video, clear of the header and the fade at the bottom. */
const SAMPLE_AREA = { left: 0.4, top: 0.18, right: 1, bottom: 0.62 };
const CONTENT_CLEARANCE_PX = 32;
const MIN_SAMPLE_PX = 16;

export type TrailerHero = { hero: HTMLElement; content: HTMLElement | undefined };

type Sample = { width: number; height: number; pixels: Uint8Array };

function regionOf({ hero, content }: TrailerHero) {
    const bounds = hero.getBoundingClientRect();
    const contentRight = content ? content.getBoundingClientRect().right + CONTENT_CLEARANCE_PX : 0;
    const x = Math.max(0, Math.round(Math.max(bounds.left + bounds.width * SAMPLE_AREA.left, contentRight)));
    const y = Math.max(0, Math.round(bounds.top + bounds.height * SAMPLE_AREA.top));
    const right = Math.min(window.innerWidth, Math.round(bounds.left + bounds.width * SAMPLE_AREA.right));
    const bottom = Math.min(window.innerHeight, Math.round(bounds.top + bounds.height * SAMPLE_AREA.bottom));
    if (right - x < MIN_SAMPLE_PX || bottom - y < MIN_SAMPLE_PX) return null;
    return { x, y, width: right - x, height: bottom - y };
}

function toImageData({ width, height, pixels }: Sample) {
    const rgba = new Uint8ClampedArray(pixels.length);
    for (let index = 0; index < pixels.length; index += 4) {
        rgba[index] = pixels[index + 2];
        rgba[index + 1] = pixels[index + 1];
        rgba[index + 2] = pixels[index];
        rgba[index + 3] = 255;
    }
    return new ImageData(rgba, width, height);
}

/** Tints the home page from the frames the hero trailer is showing; only the desktop app can read its own window. */
export function followTrailerColours(getHero: () => TrailerHero | undefined, isPlaying: () => boolean) {
    const sampleRegion = window.electronAPI?.sampleRegion;
    if (!sampleRegion) return () => {};

    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const sample = async () => {
        const hero = getHero();
        const region = hero && isPlaying() && !document.hidden ? regionOf(hero) : null;
        const frame = region && (await sampleRegion(region));
        if (stopped) return;
        if (frame) setRestingAmbient(toImageData(frame), true);
        timer = setTimeout(sample, SAMPLE_INTERVAL_MS);
    };

    void sample();
    return () => {
        stopped = true;
        clearTimeout(timer);
    };
}
