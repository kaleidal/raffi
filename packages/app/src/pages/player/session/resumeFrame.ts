import { captureFrame } from "./videoSession";

/** Freezes the current frame, so a seek or rebuffer shows the picture it left off on. */
export function captureResumeFrame(
    video: HTMLVideoElement | undefined,
    canvas: HTMLCanvasElement | undefined,
    previous: string | null,
): string | null {
    if (video && canvas && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
        captureFrame(video, canvas);
    }
    if (canvas && canvas.width > 0 && canvas.height > 0) {
        try {
            return canvas.toDataURL("image/jpeg", 0.72);
        } catch {
            // A cross-origin frame taints the canvas, so there is nothing to export.
        }
    }
    return previous;
}
