import { get, fromStore } from "svelte/store";
import { channelQuery, closeLibrary, library, openSource, zapOrder } from "../../lib/live/library";
import { filterChannels, groupChoices } from "../../lib/live/lineup";
import { ALL_CHANNELS, FAVOURITES, lastLiveGroups, lastLiveSource, liveLayout } from "../../lib/live/preferences";
import { liveSettings, loadLiveSettings, toggleFavourite } from "../../lib/live/sources";
import type { LiveChannel, LiveSource } from "../../lib/live/types";
import { router } from "../../lib/stores/router";

const CLOCK_TICK_MS = 30_000;
const HIGHLIGHT_DELAY_MS = 120;

/** The Live TV page's state: which source and group are open, and the channels they leave to pick from. */
export class LiveBrowser {
	private readonly settings = fromStore(liveSettings);
	private readonly openLibrary = fromStore(library);
	private readonly storedGroups = fromStore(lastLiveGroups);
	private readonly preferredLayout = fromStore(liveLayout);
	private readonly search = fromStore(channelQuery);
	private highlightTimer: ReturnType<typeof setTimeout> | undefined;
	private pointed = $state.raw<LiveChannel | null>(null);

	settingsLoaded = $state(false);
	now = $state(Date.now());

	readonly sources = $derived.by(() => this.settings.current.sources);
	readonly source = $derived.by(() => this.openLibrary.current.source);
	readonly lineup = $derived.by(() => this.openLibrary.current.lineup);
	readonly favourites = $derived.by(() => new Set(this.settings.current.favourites));
	readonly groups = $derived.by(() => (this.lineup ? groupChoices(this.lineup.groups, this.hasFavourites) : []));
	readonly group = $derived.by(() => {
		const stored = this.source ? this.storedGroups.current[this.source.id] : undefined;
		if (stored && this.groups.includes(stored)) return stored;
		return this.hasFavourites ? FAVOURITES : ALL_CHANNELS;
	});
	readonly channels = $derived.by(() =>
		this.lineup ? filterChannels(this.lineup.channels, this.group, this.search.current, this.favourites) : [],
	);
	readonly layout = $derived.by(() => {
		if (this.preferredLayout.current !== "auto") return this.preferredLayout.current;
		return this.lineup?.channels.some((channel) => channel.guideId) ? "guide" : "grid";
	});
	readonly highlighted = $derived.by(() => {
		const pointed = this.pointed;
		return pointed && this.channels.some((channel) => channel.id === pointed.id) ? pointed : (this.channels[0] ?? null);
	});
	/** Changes whenever a different set of channels should start again from the top. */
	readonly view = $derived.by(() => `${this.source?.id}:${this.group}:${this.search.current}:${this.layout}`);
	readonly busy = $derived.by(() => this.openLibrary.current.loading || this.openLibrary.current.guideLoading);
	readonly error = $derived.by(() => this.openLibrary.current.error);
	/** What's being fetched or couldn't be, while there are still channels to show. */
	readonly status = $derived.by(() => {
		const { loading, error, guideLoading, guideError } = this.openLibrary.current;
		if (loading) return "Updating channels";
		if (guideLoading) return "Loading guide";
		if (error) return "Couldn't update channels";
		return guideError ? "Guide unavailable" : "";
	});
	readonly statusDetails = $derived.by(() => this.openLibrary.current.error ?? this.openLibrary.current.guideError);

	private readonly hasFavourites = $derived.by(() =>
		Boolean(this.lineup?.channels.some((channel) => this.favourites.has(channel.id))),
	);

	/** Opens the last source and keeps the clock going until the returned function is called. */
	start() {
		channelQuery.set("");
		void loadLiveSettings().then(({ sources }) => {
			this.settingsLoaded = true;
			const remembered = sources.find((source) => source.id === get(lastLiveSource)) ?? sources[0];
			if (remembered) this.select(remembered);
		});
		const clock = setInterval(() => (this.now = Date.now()), CLOCK_TICK_MS);
		return () => {
			clearInterval(clock);
			clearTimeout(this.highlightTimer);
			channelQuery.set("");
		};
	}

	select(source: LiveSource, force = false) {
		lastLiveSource.set(source.id);
		channelQuery.set("");
		void openSource(source, { force });
	}

	refresh() {
		if (this.source) this.select(this.source, true);
	}

	/** Moves on when the source that was just removed is the open one. */
	removed(sourceId: string) {
		if (this.source?.id !== sourceId) return;
		if (this.sources[0]) this.select(this.sources[0]);
		else closeLibrary();
	}

	chooseGroup(group: string) {
		const { source } = this;
		if (source) lastLiveGroups.update((stored) => ({ ...stored, [source.id]: group }));
	}

	/** Keeps the group that's open, so a first favourite doesn't switch the page over to favourites. */
	toggleFavourite(channel: LiveChannel) {
		this.chooseGroup(this.group);
		void toggleFavourite(channel.id);
	}

	highlight(channel: LiveChannel) {
		clearTimeout(this.highlightTimer);
		this.highlightTimer = setTimeout(() => (this.pointed = channel), HIGHLIGHT_DELAY_MS);
	}

	play(channel: LiveChannel) {
		if (!this.source) return;
		zapOrder.set(this.channels);
		router.navigate("live-player", { sourceId: this.source.id, channelId: channel.id });
	}
}
