import type { TrackOptions } from "../../../components/player/tracks/types";
import type { ShowResponse } from "../../../lib/library/types/meta_types";
import type { Chapter } from "../types";
import type AndroidSeekBar from "./AndroidSeekBar.svelte";
import type { NativePlaybackState } from "./nativePlayback";

/** What the player hands to its controls, which phones and TVs each draw their own way. */
export type AndroidControlsProps = {
	visible: boolean;
	playback: NativePlaybackState;
	metaData: ShowResponse | null;
	season: number | null;
	episode: number | null;
	chapters: Chapter[];
	skipLabel: string | null;
	hasNextEpisode: boolean;
	/** The episode is down to its credits. */
	nextEpisodeHighlighted: boolean;
	fit: "contain" | "cover";
	tracks: TrackOptions;
	tracksOpen: boolean;
	panel: HTMLDivElement | null;
	seekBar: AndroidSeekBar | null;
	seekElement: HTMLDivElement | null;
	onToggle: () => void;
	onSeek: (time: number) => void;
	onScrubbingChange: (scrubbing: boolean) => void;
	onClose: () => void;
	onSkip: () => void;
	onNextEpisode: () => void;
	onTracksOpenChange: (open: boolean) => void;
	onToggleFit: () => void;
};
