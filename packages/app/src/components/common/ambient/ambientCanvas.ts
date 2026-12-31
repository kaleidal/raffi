/** Pixels in the glow; its shape follows the box it fills so the picture is cropped rather than stretched. */
const AREA = 64 * 36;
/** Moving video is blurred into broad colour so its shapes and quick cuts don't show through as blobs. */
const STILL_BLUR_PX = 2;
const LIVE_BLUR_PX = 6;
/** How quickly the glow catches up with a new picture: stills drift over, moving video follows closely. */
const STILL_EASE_MS = 420;
const LIVE_EASE_MS = 380;
const SETTLED_AFTER_EASES = 4;

/** Limits how often the glow redraws, because each step repaints everything above it too. */
export type AmbientPacing = {
    minStepMs: number;
    /** While true the glow holds still, then carries on from where it stopped. */
    isPaused: () => boolean;
};

/** A picture the glow can show: a decoded image, or raw pixels from a moving video. */
export type AmbientSource = HTMLImageElement | ImageData;

const sizeOf = (source: AmbientSource) =>
    source instanceof ImageData
        ? { width: source.width, height: source.height }
        : { width: source.naturalWidth, height: source.naturalHeight };

const offscreenContext = () => document.createElement("canvas").getContext("2d", { alpha: false })!;

/**
 * A soft, blurred glow that eases toward each picture it is given, so a stream of video
 * frames blends continuously instead of fading in one step at a time. Every frame mixes
 * the glow as it was when the picture arrived with the picture itself, so rounding never
 * builds up into bands.
 */
export class AmbientCanvas {
    private readonly display: CanvasRenderingContext2D;
    private readonly from = offscreenContext();
    private readonly target = offscreenContext();
    private readonly pixels = document.createElement("canvas");
    private readonly resizes = new ResizeObserver(([entry]) => this.fit(entry.contentRect));
    private width = 0;
    private height = 0;
    private source: AmbientSource | undefined;
    private live = false;
    private elapsed = 0;
    private steppedAt = 0;
    private frame = 0;

    constructor(
        private readonly canvas: HTMLCanvasElement,
        private readonly pacing?: AmbientPacing,
    ) {
        this.display = canvas.getContext("2d", { alpha: false })!;
        this.fit(canvas.getBoundingClientRect());
        this.resizes.observe(canvas);
    }

    /** Eases toward `source`; `immediately` jumps straight to it, for when the glow is hidden anyway. */
    show(source: AmbientSource, live: boolean, immediately: boolean) {
        this.source = source;
        this.live = live;
        this.from.drawImage(this.display.canvas, 0, 0);
        this.paintTarget();
        if (immediately) {
            cancelAnimationFrame(this.frame);
            this.frame = 0;
            this.display.drawImage(this.target.canvas, 0, 0);
            return;
        }
        this.elapsed = 0;
        this.steppedAt = performance.now();
        if (!this.frame) this.frame = requestAnimationFrame(this.step);
    }

    destroy() {
        cancelAnimationFrame(this.frame);
        this.resizes.disconnect();
    }

    private fit(box: { width: number; height: number }) {
        if (!box.width || !box.height) return;
        const width = Math.round(Math.sqrt((AREA * box.width) / box.height));
        const height = Math.round(AREA / width);
        if (width === this.width && height === this.height) return;
        this.width = width;
        this.height = height;
        for (const context of [this.display, this.from, this.target]) {
            context.canvas.width = width;
            context.canvas.height = height;
        }
        if (!this.source) return;
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.paintTarget();
        this.display.drawImage(this.target.canvas, 0, 0);
    }

    private paintTarget() {
        const source = this.source!;
        const blur = this.live ? LIVE_BLUR_PX : STILL_BLUR_PX;
        const image = source instanceof ImageData ? this.toCanvas(source) : source;
        const { width, height } = sizeOf(source);
        const scale = Math.max(this.width / width, this.height / height);
        const drawWidth = width * scale;
        const drawHeight = height * scale;
        const context = this.target;
        if (!(source instanceof ImageData)) {
            context.fillStyle = getComputedStyle(this.canvas).getPropertyValue("--raffi-canvas");
            context.fillRect(0, 0, this.width, this.height);
        }
        context.filter = `blur(${blur}px) saturate(1.6)`;
        context.drawImage(
            image,
            (this.width - drawWidth) / 2 - blur * 2,
            (this.height - drawHeight) / 2 - blur * 2,
            drawWidth + blur * 4,
            drawHeight + blur * 4,
        );
        context.filter = "none";
    }

    private toCanvas(pixels: ImageData) {
        if (this.pixels.width !== pixels.width || this.pixels.height !== pixels.height) {
            this.pixels.width = pixels.width;
            this.pixels.height = pixels.height;
        }
        this.pixels.getContext("2d")!.putImageData(pixels, 0, 0);
        return this.pixels;
    }

    private step = (now: number) => {
        const sinceStep = Math.max(0, now - this.steppedAt);
        if (this.pacing) {
            const paused = this.pacing.isPaused();
            if (paused) this.steppedAt = now;
            if (paused || sinceStep < this.pacing.minStepMs) {
                this.frame = requestAnimationFrame(this.step);
                return;
            }
        }
        this.steppedAt = now;
        this.elapsed += sinceStep;
        const ease = this.live ? LIVE_EASE_MS : STILL_EASE_MS;
        const settled = this.elapsed >= ease * SETTLED_AFTER_EASES;
        this.display.drawImage(this.from.canvas, 0, 0);
        this.display.globalAlpha = settled ? 1 : 1 - Math.exp(-this.elapsed / ease);
        this.display.drawImage(this.target.canvas, 0, 0);
        this.display.globalAlpha = 1;
        this.frame = settled ? 0 : requestAnimationFrame(this.step);
    };
}
