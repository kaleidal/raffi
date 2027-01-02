import { isTorrentSource } from "../../stores/torrenting";
import type { Stream, StreamAvailabilityHint } from "../types";
import { parseStreamMetadata } from "./streamParsing";

/** What an addon says about a link that a debrid service may still be preparing. Other sources have nothing to wait for. */
export function availabilityHint(stream: Stream): StreamAvailabilityHint | null {
    if (stream.raffiSource === "local" || stream.raffiSource === "direct" || isTorrentSource(stream)) return null;
    const meta = parseStreamMetadata(stream);
    return {
        cacheHint: meta.isCached,
        providerLabel: meta.debridServiceLabel,
        dashboardUrl: meta.debridDashboardUrl,
        expectedSizeBytes: meta.sizeInMb == null ? null : meta.sizeInMb * 1024 * 1024,
    };
}
