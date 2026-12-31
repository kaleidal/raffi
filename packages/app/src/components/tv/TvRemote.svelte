<script lang="ts">
    import { onDestroy } from "svelte";
    import { fly, scale } from "svelte/transition";
    import { TvMinimalPlay } from "@lucide/svelte";
    import { tvChoice, tvPanelOpen } from "../../lib/tvLink/remote/playOnTv";
    import { startTvRemote } from "../../lib/tvLink/remote/remote";
    import { currentTv } from "../../lib/tvLink/remote/tvs";
    import { router } from "../../lib/stores/router";
    import TvPicker from "./TvPicker.svelte";
    import TvRemotePanel from "./TvRemotePanel.svelte";

    onDestroy(startTvRemote());

    /** The players have a corner of their own for it. */
    const watchingHere = $derived($router.page === "player" || $router.page === "live-player");
    const tv = $derived(watchingHere ? null : $currentTv);
</script>

{#if tv && $tvPanelOpen}
    <div class="tv-remote fixed z-[150]" transition:fly={{ y: 16, duration: 200 }}>
        <TvRemotePanel {tv} opens="up" onHide={() => tvPanelOpen.set(false)} />
    </div>
{:else if tv?.state.playback}
    <button
        class="tv-remote fixed z-[150] flex size-14 items-center justify-center rounded-full bg-raised/85 text-ink shadow-[0_18px_54px_rgba(0,0,0,0.5)] backdrop-blur-2xl transition-[background-color,scale] duration-150 hover:bg-raised active:scale-95"
        aria-label="Show TV remote"
        title={tv.state.playback.title}
        onclick={() => tvPanelOpen.set(true)}
        transition:scale={{ start: 0.8, duration: 200 }}
    >
        <TvMinimalPlay size={24} strokeWidth={2} />
    </button>
{/if}

{#if $tvChoice}
    <TvPicker onChoose={$tvChoice} />
{/if}

<style>
    .tv-remote {
        right: clamp(16px, 1.6vw, 28px);
        bottom: clamp(16px, 1.6vw, 28px);
    }

    /* Clears the search bar, which sits along the bottom of narrow screens. */
    @media (orientation: portrait) {
        .tv-remote {
            bottom: calc(clamp(20px, 3vh, 32px) + clamp(56px, 4vw, 80px) + 12px);
        }
    }
</style>
