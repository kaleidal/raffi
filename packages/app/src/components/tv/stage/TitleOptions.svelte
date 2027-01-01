<script lang="ts">
    import type { Component } from "svelte";
    import { Film, Info, ListVideo, Plus, Trash, X } from "@lucide/svelte";
    import Dialog from "../../common/dialog/Dialog.svelte";
    import ListsPopup from "../../meta/modals/ListsPopup.svelte";
    import TrailerModal from "../../meta/modals/TrailerModal.svelte";
    import { forgetProgress, hideFromContinueWatching } from "../../../lib/db/db";
    import { chooseSource, openTitlePage } from "../../../lib/tv/stage/actions";
    import type { StageItem } from "../../../lib/tv/stage/types";

    type Option = { label: string; icon: Component<{ size?: number }>; run: () => void };

    let {
        item = $bindable(),
        onWatchingDropped,
    }: { item: StageItem | null; onWatchingDropped?: (imdbId: string) => void } = $props();

    /** Stays set after the menu closes, for the list and trailer dialogs it leads to. */
    let target = $state.raw<StageItem | null>(null);
    let showLists = $state(false);
    let showTrailer = $state(false);

    $effect(() => {
        if (item) target = item;
    });

    async function dropWatching(drop: (imdbId: string) => Promise<void>, imdbId: string) {
        await drop(imdbId);
        onWatchingDropped?.(imdbId);
    }

    function optionsFor({ title, watching }: StageItem): Option[] {
        return [
            { label: "Details", icon: Info, run: () => openTitlePage(title) },
            ...(watching ? [{ label: "Choose a source", icon: ListVideo, run: () => chooseSource(title, watching) }] : []),
            { label: "Add to list", icon: Plus, run: () => (showLists = true) },
            ...(title.trailerId ? [{ label: "Watch trailer", icon: Film, run: () => (showTrailer = true) }] : []),
            ...(watching
                ? [
                      { label: "Remove from this row", icon: X, run: () => void dropWatching(hideFromContinueWatching, title.imdbId) },
                      { label: "Forget progress", icon: Trash, run: () => void dropWatching(forgetProgress, title.imdbId) },
                  ]
                : []),
        ];
    }

    function choose(option: Option) {
        item = null;
        option.run();
    }
</script>

{#if item}
    <Dialog title={item.title.name} onClose={() => (item = null)} class="max-w-[420px]">
        <div class="-mx-2 flex flex-col gap-1">
            {#each optionsFor(item) as option, index (option.label)}
                <button
                    data-tv-autofocus={index === 0 || undefined}
                    class="flex items-center gap-3.5 rounded-full px-4 py-3 text-left text-lg font-medium text-ink/80 hover:bg-ink/8 hover:text-ink"
                    onclick={() => choose(option)}
                >
                    <option.icon size={20} />
                    {option.label}
                </button>
            {/each}
        </div>
    </Dialog>
{/if}

{#if target}
    <ListsPopup bind:visible={showLists} imdbId={target.title.imdbId} type={target.title.type} />
    {#if target.title.trailerId}
        <TrailerModal bind:visible={showTrailer} ytId={target.title.trailerId} />
    {/if}
{/if}
