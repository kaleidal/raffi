import { fromStore } from "svelte/store";
import type { Addon } from "../../../../lib/db/db";
import { allowTorrenting, isTorrentSource } from "../../../../lib/stores/torrenting";
import { pickBestStream, rankingContext } from "../../../../lib/streams/ranking/streamRanking";
import type { Stream } from "../../../../lib/streams/types";
import { languageName } from "../../../../lib/utils/languages";
import { failedStreamKeys, streamFailureMessage } from "../../../../pages/meta/metaState";
import {
    applyStreamFilters,
    buildEnrichedStreams,
    getAudioLanguageFilterOptions,
    getAvailableStreamFilterOptions,
    getFilteredAddons,
} from "./streamFilters";
import type { StreamFilterState } from "./types";

const NO_FILTERS: StreamFilterState = {
    resolutionFilter: "all",
    audioLanguageFilter: "all",
    sortOption: "recommended",
    videoCodecFilter: "all",
    dynamicRangeFilter: "all",
    availabilityFilter: "all",
    sizeFilter: "all",
};

export type FilterOption = { label: string; value: string };
export type FilterGroup = { key: keyof StreamFilterState; label: string; options: FilterOption[]; value: string };

/** The sources found for a title, narrowed down and sorted the way the viewer asked. */
export class StreamPicker {
    private chosen = $state.raw(NO_FILTERS);
    private readonly failedKeys = fromStore(failedStreamKeys);
    private readonly failure = fromStore(streamFailureMessage);
    private readonly torrenting = fromStore(allowTorrenting);
    private readonly ranking = rankingContext();

    private readonly streams = $derived.by(() => {
        const found = this.getStreams();
        return this.torrenting.current ? found : found.filter((stream) => !isTorrentSource(stream));
    });
    private readonly enriched = $derived.by(() => buildEnrichedStreams(this.streams, this.failedKeys.current));
    private readonly available = $derived.by(() => getAvailableStreamFilterOptions(this.enriched));
    private readonly languages = $derived.by(() =>
        getAudioLanguageFilterOptions(this.enriched).map((value) => ({ label: value === "all" ? "Any language" : (languageName(value) ?? value), value })),
    );

    /** How many there are before filtering. */
    readonly found = $derived.by(() => this.streams.length);
    readonly addons = $derived.by(() => getFilteredAddons(this.getAddons()));
    readonly resolutions = $derived.by(() => this.available.resolutions);

    /** What was chosen, without anything these sources don't come in. */
    readonly filters = $derived.by((): StreamFilterState => {
        const { resolutions, codecs, dynamicRanges, availability, sizes } = this.available;
        const offered = <T extends string>(options: { value: T }[], value: T) =>
            options.some((option) => option.value === value) ? value : ("all" as T);
        return {
            ...this.chosen,
            resolutionFilter: offered(resolutions, this.chosen.resolutionFilter),
            audioLanguageFilter: offered(this.languages, this.chosen.audioLanguageFilter),
            videoCodecFilter: offered(codecs, this.chosen.videoCodecFilter),
            dynamicRangeFilter: offered(dynamicRanges, this.chosen.dynamicRangeFilter),
            availabilityFilter: offered(availability, this.chosen.availabilityFilter),
            sizeFilter: offered(sizes, this.chosen.sizeFilter),
        };
    });

    /** The filters beyond resolution that would make a difference here. */
    readonly groups = $derived.by((): FilterGroup[] => {
        const { codecs, dynamicRanges, availability, sizes } = this.available;
        const group = (key: FilterGroup["key"], label: string, options: FilterOption[], fewest: number) =>
            options.length >= fewest ? [{ key, label, options, value: this.filters[key] }] : [];
        return [
            ...group("audioLanguageFilter", "Audio language", this.languages, 3),
            ...group("videoCodecFilter", "Video codec", codecs, 3),
            ...group("dynamicRangeFilter", "Dynamic range", dynamicRanges, 3),
            ...group("availabilityFilter", "Availability", availability, 2),
            ...group("sizeFilter", "Maximum size", sizes, 2),
        ];
    });
    readonly activeCount = $derived.by(() => this.groups.filter((group) => group.value !== "all").length);

    readonly shown = $derived.by(() => applyStreamFilters(this.enriched, this.filters, this.ranking));
    readonly best = $derived.by(
        () => pickBestStream(this.shown, this.ranking) ?? this.shown.find((item) => !item.isFailed) ?? null,
    );
    readonly isDirect = $derived.by(() => this.streams.some((stream) => stream.raffiSource === "direct"));
    /** Nothing was found because there's no addon to find it. */
    readonly needsAddon = $derived.by(
        () =>
            this.streams.length === 0 &&
            this.addons.length === 0 &&
            !this.failure.current.toLowerCase().includes("direct link"),
    );

    constructor(
        private readonly getStreams: () => Stream[],
        private readonly getAddons: () => Addon[],
    ) {}

    set(key: keyof StreamFilterState, value: string) {
        this.chosen = { ...this.filters, [key]: value };
    }

    clear() {
        this.chosen = NO_FILTERS;
    }
}
