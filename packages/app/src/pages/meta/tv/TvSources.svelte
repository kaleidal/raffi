<script lang="ts">
    import { tick } from "svelte";
    import { fade } from "svelte/transition";
    import { SlidersHorizontal } from "@lucide/svelte";
    import AmbientBackdrop from "../../../components/common/ambient/AmbientBackdrop.svelte";
    import ShapeLoader from "../../../components/common/loading/ShapeLoader.svelte";
    import { portal } from "../../../components/common/portal";
    import type { StreamsPopupProps } from "../../../components/meta/modals/streams/props";
    import { StreamPicker } from "../../../components/meta/modals/streams/streamPicker.svelte";
    import { preferredLanguage } from "../../../lib/utils/languages";
    import { openSettings } from "../../../lib/stores/settings";
    import { withAvailabilityHint } from "../../../lib/streams/ranking/streamSelection";
    import TvSourceFilters from "./TvSourceFilters.svelte";
    import TvSourceRow from "./TvSourceRow.svelte";
    import TvSourcesTitle from "./TvSourcesTitle.svelte";

    let {
        visible,
        addons,
        selectedAddon = $bindable(),
        loadingStreams,
        streams,
        metaData,
        selectedEpisode,
        progressMap,
        onClose,
        onStreamClick,
    }: StreamsPopupProps = $props();

    let filtering = $state(false);
    let page = $state.raw<HTMLDivElement>();
    let moved = false;

    const picker = new StreamPicker(
        () => streams,
        () => addons,
    );

    /** The viewer's own language, when only some of the sources have it. */
    const ownLanguage = $derived(
        picker.groups
            .find((group) => group.key === "audioLanguageFilter")
            ?.options.find((option) => option.value === preferredLanguage()),
    );
    const inOwnLanguage = $derived(picker.filters.audioLanguageFilter === ownLanguage?.value);
    const choosesAddon = $derived(picker.addons.length > 1 && !picker.isDirect);
    const hasFilters = $derived(choosesAddon || picker.found > 1);

    /** Sources can take a while to arrive, so the remote goes to the best one then, unless it has been used in the meantime. */
    $effect(() => {
        if (loadingStreams) moved = false;
        else if (page && picker.best && !moved && !filtering) void tick().then(focusBest);
    });

    function focusBest() {
        page?.querySelector<HTMLElement>("[data-tv-autofocus]")?.focus({ preventScroll: true });
    }

    function onKeydown(event: KeyboardEvent) {
        if (event.key === "Escape") onClose();
        else moved = true;
    }
</script>

{#snippet pill(label: string, selected: boolean, onclick: () => void)}
    <button
        class="h-11.5 shrink-0 rounded-full px-5.5 text-[17px] font-semibold whitespace-nowrap {selected ? 'bg-ink/28' : 'bg-ink/10 text-ink/80'}"
        aria-pressed={selected}
        {onclick}
    >
        {label}
    </button>
{/snippet}

{#if visible}
    <div
        bind:this={page}
        use:portal
        class="fixed inset-0 z-50 bg-canvas text-ink scheme-dark"
        transition:fade={{ duration: 200 }}
        onkeydown={onKeydown}
        role="dialog"
        aria-modal="true"
        aria-label="Choose a source"
        tabindex="-1"
    >
        <div class="absolute inset-0 opacity-50">
            <AmbientBackdrop src={metaData.meta.background} even />
        </div>

        <TvSourcesTitle {metaData} {selectedEpisode} {progressMap} />

        <div class="absolute top-14 right-16 bottom-0 left-[528px] flex flex-col gap-4">
            {#if hasFilters}
                <div class="flex items-center gap-3">
                    <div class="no-scrollbar -m-2 flex min-w-0 flex-1 gap-3 overflow-x-auto p-2">
                        {#if picker.resolutions.length > 2}
                            {#each picker.resolutions as option (option.value)}
                                {@render pill(option.label, picker.filters.resolutionFilter === option.value, () =>
                                    picker.set("resolutionFilter", option.value),
                                )}
                            {/each}
                        {/if}
                        {#if ownLanguage}
                            {@render pill(ownLanguage.label, inOwnLanguage, () =>
                                picker.set("audioLanguageFilter", inOwnLanguage ? "all" : ownLanguage.value),
                            )}
                        {/if}
                    </div>
                    <button
                        class="flex h-11.5 shrink-0 items-center gap-2.5 rounded-full bg-ink/10 px-5.5 text-[17px] font-semibold whitespace-nowrap text-ink/80"
                        onclick={() => (filtering = true)}
                    >
                        <SlidersHorizontal size={18} />
                        {picker.activeCount > 0 ? `Filters · ${picker.activeCount}` : "Filters"}
                    </button>
                </div>
            {/if}

            {#if loadingStreams}
                <div class="flex flex-1 items-center justify-center pb-14">
                    <ShapeLoader size="52px" />
                </div>
            {:else if picker.shown.length > 0}
                <div class="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-14">
                    {#each picker.shown as item (item.key)}
                        <TvSourceRow {item} best={item === picker.best} onclick={() => onStreamClick(withAvailabilityHint(item))} />
                    {/each}
                </div>
            {:else}
                <div class="flex flex-1 flex-col items-center justify-center gap-6 pb-14 text-center">
                    {#if picker.needsAddon}
                        <div>
                            <h2 class="text-[26px] font-semibold">Add a stream addon</h2>
                            <p class="mt-2 max-w-md text-lg text-ink/65">Raffi finds online sources through community addons that offer streams.</p>
                        </div>
                        <button
                            data-tv-autofocus
                            class="h-13 rounded-full bg-accent px-6.5 text-lg font-semibold text-on-accent"
                            onclick={() => openSettings("addons", "stream")}
                        >
                            Open Addons
                        </button>
                    {:else if picker.found === 0}
                        <p class="text-[22px] font-medium text-ink/65">No sources found</p>
                    {:else}
                        <p class="text-[22px] font-medium text-ink/65">No sources match these filters</p>
                        <button data-tv-autofocus class="h-13 rounded-full bg-ink/13 px-6.5 text-lg font-semibold" onclick={() => picker.clear()}>
                            Clear filters
                        </button>
                    {/if}
                </div>
            {/if}
        </div>
    </div>

    {#if filtering}
        <TvSourceFilters {picker} {choosesAddon} bind:selectedAddon onClose={() => (filtering = false)} />
    {/if}
{/if}
