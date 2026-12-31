<script lang="ts">
    import { ChevronDown, ChevronUp, TvMinimalPlay } from "@lucide/svelte";
    import TrackPanel from "../player/tracks/TrackPanel.svelte";
    import type { TvCommand } from "../../lib/tvLink/protocol";
    import { switchTv } from "../../lib/tvLink/remote/playOnTv";
    import { sendToTv, tvs, type RemoteTv } from "../../lib/tvLink/remote/tvs";
    import TvKeyboard from "./TvKeyboard.svelte";
    import TvPlayback from "./TvPlayback.svelte";

    let {
        tv,
        opens,
        onHide,
    }: {
        tv: RemoteTv;
        /** Which way the panel unfolds from its corner of the screen. */
        opens: "up" | "down";
        onHide: () => void;
    } = $props();

    const trackPanelId = $props.id();
    let tracksOpen = $state(false);

    const { playback, tracks, field } = $derived(tv.state);

    const send = (command: TvCommand) => sendToTv(tv.id, command);
</script>

<div class="relative w-[min(380px,calc(100vw-32px))]">
    {#if tracksOpen && tracks}
        <div
            class="absolute right-0 z-10 {opens === 'up'
                ? 'bottom-full mb-3'
                : 'top-full mt-3 [@media(max-height:640px)]:top-0 [@media(max-height:640px)]:mt-0'}"
        >
            <TrackPanel
                id={trackPanelId}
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
            <TvMinimalPlay size={18} strokeWidth={2} class="shrink-0 text-ink/60" />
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
                onclick={onHide}
            >
                {#if opens === "up"}
                    <ChevronDown size={20} strokeWidth={2} />
                {:else}
                    <ChevronUp size={20} strokeWidth={2} />
                {/if}
            </button>
        </div>

        {#if playback}
            <TvPlayback {playback} receivedAt={tv.playbackAt} {trackPanelId} bind:tracksOpen onCommand={send} />
        {/if}
        {#if field || !playback}
            <TvKeyboard {field} onType={(value) => send({ type: "text", value })} onSubmit={() => send({ type: "submit" })} />
        {/if}
    </section>
</div>
