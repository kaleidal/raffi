import type { Addon } from "../../../../lib/db/db";
import type { ShowResponse } from "../../../../lib/library/types/meta_types";
import type { ProgressMap } from "../../../../lib/library/types/progress";
import type { Stream } from "../../../../lib/streams/types";
import type { EpisodeRef } from "../../../../pages/meta/types";

/** What picking a source needs to know, whether it shows as a side panel or fills a TV. */
export type StreamsPopupProps = {
    visible: boolean;
    addons: Addon[];
    selectedAddon: string;
    loadingStreams: boolean;
    streams: Stream[];
    metaData: ShowResponse;
    selectedEpisode: EpisodeRef | null;
    progressMap: ProgressMap;
    onClose: () => void;
    onStreamClick: (stream: Stream) => void;
};
