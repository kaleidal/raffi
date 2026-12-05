const WIDTH = 64;
const HEIGHT = 36;
/** How quickly the glow catches up with a new picture: stills drift over, moving video follows closely. */
const STILL_EASE_MS = 420;
const LIVE_EASE_MS = 160;
const SETTLED_AFTER_EASES = 6;

/** A picture the glow can show: a decoded image, or raw pixels from a moving video. */
export type AmbientSource = HTMLImageElement | ImageData;

const sizeOf = (source: AmbientSource) =>
    source instanceof ImageData
        ? { width: source.width, height: source.height }
        : { width: source.naturalWidth, height: source.naturalHeight };

/**
 * A soft, blurred glow that eases toward each picture it is given, so a stream of video
 * frames blends continuously instead of fading in one step at a time.
 */
export class AmbientCanvas {
    private readonly display: CanvasRenderingContext2D;
    private readonly target: CanvasRenderingContext2D;
    private readonly pixels = document.createElement("canvas");
    private ease = STILL_EASE_MS;
    private settleAt = 0;
    private lastFrameAt = 0;
    private frame = 0;

    constructor(private readonly canvas: HTMLCanvasElement) {
        canvas.width = WIDTH;
        canvas.height = HEIGHT;
        this.display = canvas.getContext("2d", { alpha: false })!;
        const target = document.createElement("canvas");
        target.width = WIDTH;
        target.height = HEIGHT;
        this.target = target.getContext("2d", { alpha: false })!;
    }

    /** Eases toward `source`; `immediately` jumps straight to it, for when the glow is hidden anyway. */
    show(source: AmbientSource, live: boolean, immediately: boolean) {
        this.paintTarget(source);
        if (immediately) {
            cancelAnimationFrame(this.frame);
            this.frame = 0;
            this.display.drawImage(this.target.canvas, 0, 0);
            return;
        }
        this.ease = live ? LIVE_EASE_MS : STILL_EASE_MS;
        this.settleAt = performance.now() + this.ease * SETTLED_AFTER_EASES;
        if (this.frame) return;
        this.lastFrameAt = performance.now();
        this.frame = requestAnimationFrame(this.step);
    }

    destroy() {
        cancelAnimationFrame(this.frame);
    }

    private paintTarget(source: AmbientSource) {
        const image = source instanceof ImageData ? this.toCanvas(source) : source;
        const { width, height } = sizeOf(source);
        const scale = Math.max(WIDTH / width, HEIGHT / height);
        const drawWidth = width * scale;
        const drawHeight = height * scale;
        const context = this.target;
        if (!(source instanceof ImageData)) {
            context.fillStyle = getComputedStyle(this.canvas).getPropertyValue("--raffi-canvas");
            context.fillRect(0, 0, WIDTH, HEIGHT);
        }
        context.filter = "blur(2px) saturate(1.6)";
        context.drawImage(image, (WIDTH - drawWidth) / 2 - 4, (HEIGHT - drawHeight) / 2 - 4, drawWidth + 8, drawHeight + 8);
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
        const settled = now >= this.settleAt;
        const elapsed = now - this.lastFrameAt;
        this.lastFrameAt = now;
        this.display.globalAlpha = settled ? 1 : 1 - Math.exp(-elapsed / this.ease);
        this.display.drawImage(this.target.canvas, 0, 0);
        this.display.globalAlpha = 1;
        this.frame = settled ? 0 : requestAnimationFrame(this.step);
    };
}
