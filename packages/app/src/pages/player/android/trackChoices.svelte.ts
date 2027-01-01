import { fromStore } from "svelte/store";
import { findSubtitleInLanguage, readSubtitlePreference, rememberSubtitleChoice } from "../subtitles/subtitlePreference";
import type { Track } from "../types";
import type { NativePlayback } from "./nativePlayback";
import { audioTrackOptions, subtitleChoice, subtitleTrackOptions } from "./tracks";

/** The audio and subtitles on offer for what's playing, and which of them are on. */
export class TrackChoices {
	addonSubtitles = $state.raw<Track[]>([]);
	private selectedAddonId = $state<Track["id"] | null>(null);
	private preferenceApplied = $state(false);
	private readonly native;

	readonly audio = $derived.by(() => audioTrackOptions(this.native.current));
	readonly subtitles = $derived.by(() => subtitleTrackOptions(this.native.current, this.addonSubtitles, this.selectedAddonId));

	constructor(private readonly playback: NativePlayback) {
		this.native = fromStore(playback.tracks);
	}

	reset() {
		this.addonSubtitles = [];
		this.selectedAddonId = null;
		this.preferenceApplied = false;
	}

	selectAudio = (track: Track) => this.playback.selectAudio(String(track.id));

	selectSubtitle = (track: Track) => {
		this.preferenceApplied = true;
		rememberSubtitleChoice(track);
		this.showSubtitle(track);
	};

	/** Starts each episode with subtitles the way the viewer last left them, once a matching track shows up. */
	applySubtitlePreference() {
		if (this.preferenceApplied) return;
		const options = this.subtitles;
		const preference = readSubtitlePreference();
		if (!preference || options.length < 2) return;
		const shown = options.find((track) => track.selected);
		const wanted = preference.enabled
			? findSubtitleInLanguage(options, preference.lang)
			: options.find((track) => track.id === "off");
		if (!wanted) return;
		this.preferenceApplied = true;
		if (wanted !== shown) this.showSubtitle(wanted);
	}

	private showSubtitle(track: Track) {
		this.selectedAddonId = track.isAddon ? track.id : null;
		this.playback.selectSubtitle(subtitleChoice(track));
	}
}
