<script lang="ts">
    import { onDestroy } from "svelte";
    import { fly, scale } from "svelte/transition";
    import { Cast, ChevronDown } from "@lucide/svelte";
    import TrackPanel from "../player/tracks/TrackPanel.svelte";
    import type { TvCommand } from "../../lib/tvLink/protocol";
    import { switchTv, tvChoice, tvPanelOpen } from "../../lib/tvLink/remote/playOnTv";
    import { startTvRemote } from "../../lib/tvLink/remote/remote";
    import { currentTv, sendToTv, tvs } from "../../lib/tvLink/remote/tvs";
    import { router } from "../../lib/stores/router";
    import TvKeyboard from "./TvKeyboard.svelte";
    import TvPicker from "./TvPicker.svelte";
    import TvPlayback from "./TvPlayback.svelte";

    onDestroy(startTvRemote());

    const watchingHere = $derived($router.page === "player" || $router.page === "live-player");
    const tv = $derived(watchingHere ? null : $currentTv);

    let tracksOpen = $state(false);

    const send = (command: TvCommand) => tv && sendToTv(tv.id, command);
</script>

{#if tv && $tvPanelOpen}
    {@const { playback, tracks, field } = tv.state}
    <div class="tv-remote fixed z-[150] w-[min(380px,calc(100vw-32px))]" transition:fly={{ y: 16, duration: 200 }}>
        {#if tracksOpen && tracks}
            <div class="absolute right-0 bottom-full mb-3">
                <TrackPanel
                    options={{
                        ...tracks,
                        onSelectAudio: (track) => send({ type: "audio", id: String(track.id) }),
                        onSelectSubtitle: (track) => send({ type: "subtitle", id: String(track.id) }),
                    }}
                    onClose={() => (tracksOpen = false)}
                />
            </div>
        {/if}

        <section
            class="flex flex-col gap-4 rounded-[26px] bg-raised/85 p-5 text-ink shadow-[0_30px_90px_rgba(0,0,0,0.5)] backdrop-blur-2xl"
            aria-label="TV remote"
        >
            <div class="flex items-center gap-2.5">
                <Cast size={18} strokeWidth={2} class="shrink-0 text-ink/60" />
                {#if $tvs.length > 1}
                    <button class="min-w-0 truncate font-medium transition-opacity hover:opacity-75" onclick={() => void switchTv()}>
                        {tv.name}
                    </button>
                {:else}
                    <p class="min-w-0 truncate font-medium">{tv.name}</p>
                {/if}
                <button
                    class="-my-1 -mr-1.5 ml-auto rounded-full p-1.5 text-ink/50 transition-colors hover:bg-ink/8 hover:text-ink"
                    aria-label="Hide TV remote"
                    onclick={() => tvPanelOpen.set(false)}
                >
                    <ChevronDown size={20} strokeWidth={2} />
                </button>
            </div>

            {#if playback}
                <TvPlayback {playback} receivedAt={tv.playbackAt} bind:tracksOpen onCommand={send} />
            {/if}
            {#if field || !playback}
                <TvKeyboard {field} onType={(value) => send({ type: "text", value })} onSubmit={() => send({ type: "submit" })} />
            {/if}
        </section>
    </div>
{:else if tv?.state.playback}
    <button
        class="tv-remote fixed z-[150] flex size-14 items-center justify-center rounded-full bg-raised/85 text-ink shadow-[0_18px_54px_rgba(0,0,0,0.5)] backdrop-blur-2xl transition-[background-color,scale] duration-150 hover:bg-raised active:scale-95"
        aria-label="Show TV remote"
        title={tv.state.playback.title}
        onclick={() => tvPanelOpen.set(true)}
        transition:scale={{ start: 0.8, duration: 200 }}
    >
        <Cast size={24} strokeWidth={2} />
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
