<script lang="ts">
    import { openSettings } from "../../../../lib/stores/settings";
    import ShapeLoader from "../../../common/loading/ShapeLoader.svelte";
    import StreamRow from "./StreamRow.svelte";
    import { splitStreamsBySource } from "./streamFilters";
    import type { StreamPicker } from "./streamPicker.svelte";
    import type { EnrichedStream } from "../../../../lib/streams/ranking/types";

    let {
        loadingStreams,
        picker,
        found,
        onStreamClick,
    }: {
        loadingStreams: boolean;
        picker: StreamPicker;
        /** How many sources there are before filtering. */
        found: number;
        onStreamClick: (item: EnrichedStream) => void;
    } = $props();

    const bySource = $derived(splitStreamsBySource(picker.shown));
</script>

<div class="no-scrollbar -mx-4 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
    {#if loadingStreams}
        <div class="flex justify-center py-10">
            <ShapeLoader size="40px" />
        </div>
    {:else if picker.shown.length === 0}
        {#if picker.needsAddon}
            <div class="flex flex-col items-center justify-center gap-5 px-4 py-12 text-center">
                <div class="flex max-w-md flex-col gap-2">
                    <h3 class="text-ink text-xl font-semibold">
                        Add a stream addon
                    </h3>
                    <p class="text-ink/60 text-sm leading-relaxed">
                        Raffi needs a stream addon before it can show online sources. Open Addons and install a community addon that supports Streams.
                    </p>
                </div>
                <button
                    type="button"
                    class="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-on-accent transition-colors hover:bg-accent/85"
                    onclick={() => openSettings("addons", "stream")}
                >
                    Open Addons
                </button>
            </div>
        {:else}
            <div class="text-ink/50 text-center py-10">
                {found === 0
                    ? "No streams found."
                    : "No streams match the current filters."}
            </div>
        {/if}
    {:else}
        {#if bySource.localFilteredStreams.length}
            <p class="px-4 pt-1 pb-1 text-sm font-medium text-ink/50">On this device</p>
            {#each bySource.localFilteredStreams as item (item.key)}
                <StreamRow {item} onClick={() => onStreamClick(item)} />
            {/each}

            {#if bySource.addonFilteredStreams.length}
                <p class="px-4 pt-4 pb-1 text-sm font-medium text-ink/50">Online</p>
            {/if}
        {/if}

        {#if bySource.addonFilteredStreams.length}
            {#each bySource.addonFilteredStreams as item (item.key)}
                <StreamRow {item} onClick={() => onStreamClick(item)} />
            {/each}
        {/if}
    {/if}
</div>
