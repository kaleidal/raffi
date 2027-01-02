import { requestNative, sendNative } from "../../../lib/android/bridge";
import { contentRect, frameContent, FULL_FRAME, type ContentRect } from "../../../lib/media/crop/barDetection";
import { pictureZoom, type Fit } from "../components/video/videoFit";

/** The first frames settle where the bars are; the rest catch scenes that change shape. */
const SETTLING_FRAMES = 5;
const SETTLING_INTERVAL_MS = 2_000;
const WATCHING_INTERVAL_MS = 15_000;

type NativeFrame = { pixels: string | null; width: number; height: number };
type Size = { width: number; height: number };

/** Zooms the native video so its picture fits or fills the screen, leaving out black bars baked into it. */
export function createNativeFit() {
	let fit: Fit = "contain";
	let video: Size = { width: 0, height: 0 };
	let rects: ContentRect[] = [];
	let zoom = 1;
	let playing = false;
	let source = 0;
	let timer: ReturnType<typeof setTimeout> | null = null;

	function apply() {
		const next = pictureZoom({ width: innerWidth, height: innerHeight }, video, contentRect(rects) ?? FULL_FRAME, fit);
		if (next === zoom) return;
		zoom = next;
		sendNative({ type: "player.zoom", zoom });
	}

	async function look() {
		const current = source;
		const { pixels, width, height } = await requestNative<NativeFrame>({ type: "player.frame" });
		if (current !== source) return;
		const rect = pixels && frameContent({ data: Uint8ClampedArray.from(atob(pixels), (char) => char.charCodeAt(0)), width, height });
		if (rect) {
			rects.push(rect);
			apply();
		}
		if (playing) schedule();
	}

	function schedule() {
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => void look(), rects.length < SETTLING_FRAMES ? SETTLING_INTERVAL_MS : WATCHING_INTERVAL_MS);
	}

	function stop() {
		source += 1;
		playing = false;
		if (timer) clearTimeout(timer);
	}

	addEventListener("resize", apply);

	return {
		set(mode: Fit) {
			fit = mode;
			apply();
		},
		follow(state: { playing: boolean; videoWidth: number; videoHeight: number }) {
			if (state.videoWidth !== video.width || state.videoHeight !== video.height) {
				video = { width: state.videoWidth, height: state.videoHeight };
				apply();
			}
			if (state.playing === playing) return;
			playing = state.playing;
			if (playing) schedule();
			else if (timer) clearTimeout(timer);
		},
		/** Forgets the bars of the last source. */
		reset() {
			stop();
			rects = [];
			apply();
		},
		destroy() {
			stop();
			removeEventListener("resize", apply);
		},
	};
}
