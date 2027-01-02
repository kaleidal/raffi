<script lang="ts">
    import { Film, Plus } from "../../lib/icons";
    import ContextMenu from "../common/menu/ContextMenu.svelte";
    import ListsPopup from "../meta/modals/ListsPopup.svelte";
    import TrailerModal from "../meta/modals/TrailerModal.svelte";
    import { titleMenu, type TitleMenuTarget } from "../../lib/titles/menu";

    let target = $state<TitleMenuTarget | null>(null);
    let showLists = $state(false);
    let showTrailer = $state(false);

    $effect(() => {
        if ($titleMenu) target = $titleMenu;
    });
</script>

{#if $titleMenu}
    <ContextMenu
        x={$titleMenu.x}
        y={$titleMenu.y}
        items={[
            ...($titleMenu.trailerId ? [{ label: "View Trailer", icon: Film, run: () => (showTrailer = true) }] : []),
            { label: "Add to List", icon: Plus, run: () => (showLists = true) },
        ]}
        onClose={() => titleMenu.set(null)}
    />
{/if}

{#if target}
    <ListsPopup bind:visible={showLists} imdbId={target.imdbId} type={target.type} />
    {#if target.trailerId}
        <TrailerModal bind:visible={showTrailer} ytId={target.trailerId} />
    {/if}
{/if}
