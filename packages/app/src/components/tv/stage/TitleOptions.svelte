<script lang="ts">
    import { Film, Info, ListVideo, Plus, Trash, X } from "@lucide/svelte";
    import TvOptions, { type TvOption } from "../controls/TvOptions.svelte";
    import ListsPopup from "../../meta/modals/ListsPopup.svelte";
    import TrailerModal from "../../meta/modals/TrailerModal.svelte";
    import { forgetProgress, hideFromContinueWatching } from "../../../lib/db/db";
    import { chooseSource, openTitlePage } from "../../../lib/tv/stage/actions";
    import type { StageItem } from "../../../lib/tv/stage/types";

    let {
        item = $bindable(),
        more = [],
        onWatchingDropped,
        onListsChanged,
    }: {
        item: StageItem | null;
        more?: TvOption[];
        onWatchingDropped?: (imdbId: string) => void;
        onListsChanged?: () => void;
    } = $props();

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

    function optionsFor({ title, watching }: StageItem): TvOption[] {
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
            ...more,
        ];
    }
</script>

{#if item}
    <TvOptions title={item.name} options={optionsFor(item)} onClose={() => (item = null)} />
{/if}

{#if target}
    <ListsPopup bind:visible={showLists} imdbId={target.title.imdbId} type={target.title.type} onClose={onListsChanged} />
    {#if target.title.trailerId}
        <TrailerModal bind:visible={showTrailer} ytId={target.title.trailerId} />
    {/if}
{/if}
