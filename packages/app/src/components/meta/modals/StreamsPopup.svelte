<script lang="ts">
    import { portal } from "../../common/portal";
    import { lockPageScroll } from "../../common/scrollLock";
    import ChipRail from "../../common/ChipRail.svelte";
    import { fade, fly } from "svelte/transition";
    import { Play, X } from "@lucide/svelte";
    import { streamFailureMessage } from "../../../pages/meta/metaState";
    import EpisodeHeader from "./streams/EpisodeHeader.svelte";
    import StreamsToolbar from "./streams/StreamsToolbar.svelte";
    import StreamsList from "./streams/StreamsList.svelte";
    import { withAvailabilityHint } from "../../../lib/streams/ranking/streamSelection";
    import type { EnrichedStream } from "../../../lib/streams/ranking/types";
    import type { StreamsPopupProps } from "./streams/props";
    import { StreamPicker } from "./streams/streamPicker.svelte";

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

    let filtersExpanded = $state(false);

    const picker = new StreamPicker(
        () => streams,
        () => addons,
    );

    const play = (item: EnrichedStream) => onStreamClick(withAvailabilityHint(item));

    $effect.pre(() => {
        if (visible) filtersExpanded = false;
    });
</script>

{#if visible}
    <div
        use:portal
        use:lockPageScroll
        class="fixed inset-0 z-50 bg-canvas/35"
        transition:fade={{ duration: 200 }}
        onclick={(event) => event.target === event.currentTarget && onClose()}
        onkeydown={(e) => e.key === "Escape" && onClose()}
        role="presentation"
    >
        <div
            class="streams-sheet absolute inset-y-0 right-0 flex flex-col gap-5 overflow-hidden bg-raised/70 p-[clamp(20px,2vw,32px)] shadow-[0_0_120px_rgba(0,0,0,0.45)] backdrop-blur-[40px]"
            transition:fly={{ x: 60, duration: 260 }}
            role="dialog"
            aria-modal="true"
            aria-label="Choose a stream"
        >
            <div class="flex items-start justify-between gap-4">
                <EpisodeHeader {metaData} {selectedEpisode} {progressMap} />
                <button
                    class="-mr-2 shrink-0 rounded-full p-2 text-ink/50 transition-colors hover:bg-ink/8 hover:text-ink"
                    onclick={onClose}
                    aria-label="Close streams"
                >
                    <X size={24} strokeWidth={2} />
                </button>
            </div>

            {#if $streamFailureMessage}
                <p class="rounded-2xl bg-danger/14 px-4 py-3 text-sm text-danger">{$streamFailureMessage}</p>
            {/if}

            {#if picker.best && !loadingStreams}
                {@const best = picker.best}
                <button
                    class="flex w-full items-center gap-4 rounded-full bg-accent px-6 py-3.5 text-left text-on-accent transition-colors hover:bg-accent/85"
                    onclick={() => play(best)}
                >
                    <Play size={22} strokeWidth={2.5} fill="currentColor" />
                    <span class="font-semibold">Play</span>
                    <span class="min-w-0 truncate text-sm opacity-70">
                        {[best.meta.resolutionLabel, best.meta.providerLabel].filter(Boolean).join(" · ")}
                    </span>
                </button>
            {/if}

            {#if picker.addons.length > 1 && !picker.isDirect}
                <ChipRail>
                    {#each picker.addons as addon (addon.transport_url)}
                        <button
                            type="button"
                            class="shrink-0 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors {selectedAddon === addon.transport_url
                                ? 'bg-accent text-on-accent'
                                : 'bg-ink/8 text-ink/75 hover:bg-ink/14 hover:text-ink'}"
                            onclick={() => (selectedAddon = addon.transport_url)}
                        >
                            {addon.manifest.name}
                        </button>
                    {/each}
                </ChipRail>
            {/if}

            {#if !loadingStreams && streams.length > 0}
                <StreamsToolbar
                    {picker}
                    totalCount={streams.length}
                    expanded={filtersExpanded}
                    onToggleExpanded={() => (filtersExpanded = !filtersExpanded)}
                />
            {/if}

            <StreamsList {loadingStreams} {picker} found={streams.length} onStreamClick={play} />
        </div>
    </div>
{/if}

<style>
    .streams-sheet {
        width: min(720px, 100vw);
        border-radius: 36px 0 0 36px;
    }

    @media (orientation: portrait) {
        .streams-sheet {
            border-radius: 0;
        }
    }
</style>
