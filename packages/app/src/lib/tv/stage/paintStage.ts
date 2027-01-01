import { SCREEN } from "./layout";

const GLOW = { width: 64, height: 36, blur: 4 };
/** Beside the rows, the picture sits in the top right corner. */
const CORNER = { width: 930, height: 523 };

type Stops = Array<[offset: number, alpha: number]>;
type Look = { width: number; height: number; glow: number; across: Stops; up: Stops };

const FEATURED: Look = {
	...SCREEN,
	glow: 0.25,
	across: [[0.06, 0.06], [0.34, 0.3], [0.66, 1]],
	up: [[0, 0], [0.62, 1]],
};
const BESIDE_ROWS: Look = {
	...CORNER,
	glow: 0.34,
	across: [[0, 0], [0.46, 1]],
	up: [[0.02, 0], [0.48, 1]],
};

const scratch = (width: number, height: number) => {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	return canvas.getContext("2d")!;
};

let glowScratch: CanvasRenderingContext2D | undefined;

function cover(context: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number, bleed = 0) {
	const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
	const w = image.naturalWidth * scale + bleed * 2;
	const h = image.naturalHeight * scale + bleed * 2;
	context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}

function fadeEdges(context: CanvasRenderingContext2D, { width, height, across, up }: Look) {
	context.globalCompositeOperation = "destination-in";
	for (const [stops, gradient] of [
		[across, context.createLinearGradient(0, 0, width, 0)],
		[up, context.createLinearGradient(0, height, 0, 0)],
	] as const) {
		for (const [offset, alpha] of stops) gradient.addColorStop(offset, `rgb(0 0 0 / ${alpha})`);
		context.fillStyle = gradient;
		context.fillRect(0, 0, width, height);
	}
	context.globalCompositeOperation = "source-over";
}

/**
 * Paints a title's picture fading into a glow of its own colours. It is all baked into one opaque canvas, so showing it
 * costs a TV no more than a plain image, where masks and blurs would be worked out again on every frame.
 */
export function paintStage(image: HTMLImageElement | null, featured: boolean, background: string) {
	const stage = scratch(SCREEN.width, SCREEN.height);
	stage.fillStyle = background;
	stage.fillRect(0, 0, SCREEN.width, SCREEN.height);
	if (!image) return stage.canvas;

	const look = featured ? FEATURED : BESIDE_ROWS;
	const glow = (glowScratch ??= scratch(GLOW.width, GLOW.height));
	glow.filter = `blur(${GLOW.blur}px) saturate(1.3)`;
	cover(glow, image, GLOW.width, GLOW.height, GLOW.blur * 2);
	stage.imageSmoothingQuality = "high";
	stage.globalAlpha = look.glow;
	stage.drawImage(glow.canvas, 0, 0, SCREEN.width, SCREEN.height);
	stage.globalAlpha = 1;

	const picture = scratch(look.width, look.height);
	cover(picture, image, look.width, look.height);
	fadeEdges(picture, look);
	stage.drawImage(picture.canvas, SCREEN.width - look.width, 0);
	return stage.canvas;
}
