<script lang="ts">
    import { fly } from "svelte/transition";
    import { TvMinimalPlay } from "@lucide/svelte";
    import { currentTv } from "../../lib/tvLink/remote/tvs";
    import PlayerButton from "../player/chrome/PlayerButton.svelte";
    import TvRemotePanel from "./TvRemotePanel.svelte";

    /** The remote for whatever the TV is playing, in the corner of a player that's busy with something else. */
    let { visible }: { visible: boolean } = $props();

    let open = $state(false);
</script>

{#if $currentTv && open}
    <!-- Keys pressed in here are for the TV, not for the player's shortcuts. -->
    <div
        class="pointer-events-auto scheme-dark"
        role="presentation"
        onkeydown={(event) => event.stopPropagation()}
        transition:fly={{ y: -16, duration: 200 }}
    >
        <TvRemotePanel tv={$currentTv} opens="down" onHide={() => (open = false)} />
    </div>
{:else if $currentTv?.state.playback}
    <div
        class="tv-button text-ink scheme-dark transition-[translate,opacity] duration-300 ease-out {visible
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : '-translate-y-6 opacity-0'}"
        inert={!visible}
    >
        <PlayerButton label="Show TV remote" onclick={() => (open = true)}>
            <TvMinimalPlay strokeWidth={2} />
        </PlayerButton>
    </div>
{/if}

<style>
    /* Set by each player to line the button up with its back button. */
    .tv-button {
        margin: var(--tv-button-inset);
    }
</style>
