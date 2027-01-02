import type { ShowResponse } from "../../../../lib/library/types/meta_types";
import { isTvPlatform } from "../../../../lib/shell/platform";
import { openExternal } from "../../../../lib/shell/openExternal";
import { isLikelyProviderStatusMedia } from "../../../../lib/streams/streamAvailability";
import type { StreamAvailabilityHint } from "../../../../lib/streams/types";
import type { Problem } from "../../components/loading/PlayerProblem.svelte";

/** True for the short "still downloading" clip a debrid service plays in place of a video it doesn't have yet. */
export const isStatusClip = (availability: StreamAvailabilityHint | null, metaData: ShowResponse | null, durationSeconds: number) =>
    availability != null &&
    isLikelyProviderStatusMedia({
        expectedSizeBytes: availability.expectedSizeBytes,
        durationSeconds,
        runtime: metaData?.meta?.runtime,
    });

export function notReadyProblem(availability: StreamAvailabilityHint | null, returnToStreams: () => void): Problem {
    const dashboard = isTvPlatform ? null : availability?.dashboardUrl;
    return {
        title: "Not available on demand",
        details: `${availability?.providerLabel || "Your debrid provider"} is still preparing this source. Pick another one, or come back once it's cached.`,
        actions: [
            { label: "Back to Streams", run: returnToStreams },
            ...(dashboard ? [{ label: "Open Dashboard", external: true, run: () => void openExternal(dashboard) }] : []),
        ],
    };
}
