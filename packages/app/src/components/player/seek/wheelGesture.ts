const GESTURE_GAP_MS = 200;
const DELIBERATE_TRAVEL_PX = 48;
const LINE_HEIGHT_PX = 16;

/** Vertical wheel travel in pixels, whatever unit the device reports it in. */
export const wheelPixelsY = (event: WheelEvent) =>
    event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * LINE_HEIGHT_PX;

/**
 * Touchpads stream small deltas in both directions while fingers rest on them, so a scroll
 * only counts once it travels far enough, and each gesture counts once.
 */
class WheelGesture {
    private lastAt = -Infinity;
    private travel = 0;
    private spent = false;

    /** -1 once this gesture has deliberately scrolled up, 1 for down, otherwise 0. */
    follow(event: WheelEvent): -1 | 0 | 1 {
        if (event.timeStamp - this.lastAt > GESTURE_GAP_MS) {
            this.travel = 0;
            this.spent = false;
        }
        this.lastAt = event.timeStamp;
        if (this.spent) return 0;
        this.travel += wheelPixelsY(event);
        if (Math.abs(this.travel) < DELIBERATE_TRAVEL_PX) return 0;
        this.spent = true;
        return this.travel < 0 ? -1 : 1;
    }
}

/** Shared by the seek bar and the strip it opens, so the scroll that opens the strip can't also close it. */
export const seekWheelGesture = new WheelGesture();
