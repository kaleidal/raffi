<script lang="ts">
    import { RotateCcw, RotateCw, SkipForward, Square, Subtitles } from "@lucide/svelte";
    import Slider from "../common/controls/Slider.svelte";
    import ShapeLoader from "../common/loading/ShapeLoader.svelte";
    import PlayerButton from "../player/chrome/PlayerButton.svelte";
    import PlayPauseIcon from "../player/PlayPauseIcon.svelte";
    import { TRACK_PANEL_ID } from "../player/tracks/types";
    import type { TvCommand, TvPlayback } from "../../lib/tvLink/protocol";
    import { formatTime } from "../../lib/utils/time";

    let {
        playback,
        receivedAt,
        tracksOpen = $bindable(),
        onCommand,
    }: {
        playback: TvPlayback;
        receivedAt: number;
        tracksOpen: boolean;
        onCommand: (command: TvCommand) => void;
    } = $props();

    const SKIP_SECONDS = 10;

    let now = $state(performance.now());
    let scrubbedTo = $state<number | null>(null);

    $effect(() => {
        if (!playback.advancing) return;
        const timer = setInterval(() => (now = performance.now()), 500);
        return () => clearInterval(timer);
    });

    const position = $derived(
        playback.advancing
            ? Math.min(playback.duration, playback.position + Math.max(0, now - receivedAt) / 1000)
            : playback.position,
    );
    const shownTime = $derived(scrubbedTo ?? position);
    const playing = $derived(playback.status === "playing");
    const statusText = $derived(
        { starting: "Starting…", choosing: "Pick a source on your TV", failed: "This won't play on your TV", playing: playback.subtitle }[
            playback.status
        ],
    );

    const seek = (time: number) => onCommand({ type: "seek", time: Math.max(0, Math.min(playback.duration, time)) });
</script>

<div class="flex flex-col gap-3">
    <div class="flex items-center gap-3">
        {#if playback.artwork}
            <img src={playback.artwork} alt="" class="aspect-video w-24 shrink-0 rounded-xl bg-ink/8 object-cover" />
        {/if}
        <div class="min-w-0 flex-1">
            <p class="truncate font-semibold">{playback.title}</p>
            {#if statusText}
                <p class="truncate text-sm text-ink/60">{statusText}</p>
            {/if}
        </div>
        {#if playback.status === "starting"}
            <ShapeLoader size="28px" />
        {/if}
    </div>

    {#if playing}
        <div class="flex items-center gap-3 text-sm text-ink/70 tabular-nums">
            <span>{formatTime(shownTime)}</span>
            <Slider
                value={shownTime}
                max={playback.duration}
                label="Position"
                onInput={(time) => (scrubbedTo = time)}
                onCommit={(time) => {
                    scrubbedTo = null;
                    seek(time);
                }}
            />
            <span>{formatTime(playback.duration)}</span>
        </div>
    {/if}

    <div class="flex items-center justify-between">
        <PlayerButton label="Stop" onclick={() => onCommand({ type: "stop" })}>
            <Square strokeWidth={2} />
        </PlayerButton>
        {#if playing}
            <PlayerButton label="Back {SKIP_SECONDS} seconds" onclick={() => seek(position - SKIP_SECONDS)}>
                <RotateCcw strokeWidth={2} />
            </PlayerButton>
            <button
                class="size-12 rounded-full text-ink transition-[opacity,scale] duration-150 hover:opacity-85 active:scale-92 [&_svg]:size-12"
                aria-label={playback.paused ? "Play" : "Pause"}
                onclick={() => onCommand({ type: playback.paused ? "resume" : "pause" })}
            >
                <PlayPauseIcon playing={!playback.paused} />
            </button>
            <PlayerButton label="Forward {SKIP_SECONDS} seconds" onclick={() => seek(position + SKIP_SECONDS)}>
                <RotateCw strokeWidth={2} />
            </PlayerButton>
            {#if playback.hasNext}
                <PlayerButton label="Next episode" onclick={() => onCommand({ type: "next" })}>
                    <SkipForward strokeWidth={2} />
                </PlayerButton>
            {/if}
            <PlayerButton
                label="Audio and subtitles"
                controls={TRACK_PANEL_ID}
                active={tracksOpen}
                onclick={() => (tracksOpen = !tracksOpen)}
            >
                <Subtitles strokeWidth={2} />
            </PlayerButton>
        {/if}
    </div>
</div>
