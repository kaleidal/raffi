<script lang="ts">
    import { tick } from "svelte";
    import { fade } from "svelte/transition";
    import { ChevronsRight, Pause, Play, SkipForward, Subtitles, ZoomIn, ZoomOut } from "@lucide/svelte";
    import TrackPanel from "../../../../components/player/tracks/TrackPanel.svelte";
    import TvPill from "../../../../components/tv/controls/TvPill.svelte";
    import { formatTime, timeLeft } from "../../../../lib/utils/time";
    import AndroidSeekBar from "../AndroidSeekBar.svelte";
    import type { AndroidControlsProps } from "../controlsProps";
    import NowWatching from "./NowWatching.svelte";

    let {
        visible,
        playback,
        metaData,
        season,
        episode,
        chapters,
        skipLabel,
        hasNextEpisode,
        nextEpisodeHighlighted,
        fit,
        panel = $bindable(),
        seekBar = $bindable(),
        seekElement = $bindable(),
        onToggle,
        onSeek,
        onScrubbingChange,
        onSkip,
        onNextEpisode,
        tracks,
        tracksOpen,
        onTracksOpenChange,
        onToggleFit,
    }: AndroidControlsProps = $props();

    let scrubTime = $state<number | null>(null);
    let seekFocused = $state(false);
    let buttons = $state<HTMLDivElement>();

    const paused = $derived(!playback.playWhenReady);
    const buffered = $derived(playback.duration > 0 ? [{ start: 0, end: playback.buffered }] : []);
    const shownTime = $derived(scrubTime ?? playback.position);
    const prompt = $derived(skipLabel ?? (nextEpisodeHighlighted ? "Next episode" : null));

    export const playButton = () => buttons?.querySelector<HTMLElement>("button") ?? null;

    function handleScrub(time: number | null) {
        scrubTime = time;
        onScrubbingChange(time !== null);
    }

    /** Hands focus back to the button the panel was opened from. */
    async function focusTracksButton() {
        await tick();
        buttons?.querySelector<HTMLElement>("[data-tracks] button")?.focus({ preventScroll: true });
    }

    $effect(() => {
        if (tracksOpen) return () => void focusTracksButton();
    });
</script>

<div class="pointer-events-none absolute inset-0 text-ink scheme-dark">
    <div class="scrim absolute inset-0" class:shown={visible}></div>
    <div class="scrim dim absolute inset-0" class:shown={visible && (paused || tracksOpen)}></div>

    <div
        bind:this={panel}
        class={["controls pointer-events-auto absolute inset-x-16 bottom-12 flex flex-col gap-5", { shown: visible && !tracksOpen }]}
        inert={!visible || tracksOpen}
    >
        <div class="flex items-end justify-between gap-10">
            <NowWatching {metaData} {season} {episode} expanded={paused} />
            <p class="shrink-0 text-[19px] font-medium text-ink/70 tabular-nums">
                {#if seekFocused}
                    {formatTime(shownTime)} / {formatTime(playback.duration)}
                {:else}
                    {timeLeft(playback.duration - shownTime)}
                {/if}
            </p>
        </div>

        <AndroidSeekBar
            bind:this={seekBar}
            bind:element={seekElement}
            bind:focused={seekFocused}
            time={playback.position}
            duration={playback.duration}
            {buffered}
            {chapters}
            onCommit={onSeek}
            onScrub={handleScrub}
        />

        <div bind:this={buttons} class="flex gap-3.5">
            <TvPill primary solid icon={paused ? Play : Pause} label={paused ? "Play" : "Pause"} onclick={onToggle} />
            {#if skipLabel}
                <TvPill icon={ChevronsRight} label={skipLabel} onclick={onSkip} />
            {/if}
            {#if hasNextEpisode}
                <TvPill icon={SkipForward} label="Next episode" onclick={onNextEpisode} />
            {/if}
            <span data-tracks class="contents">
                <TvPill icon={Subtitles} label="Audio and subtitles" onclick={() => onTracksOpenChange(true)} />
            </span>
            <TvPill
                icon={fit === "contain" ? ZoomIn : ZoomOut}
                label={fit === "contain" ? "Fill screen" : "Fit to screen"}
                onclick={onToggleFit}
            />
        </div>
    </div>

    {#if prompt && !visible}
        <div class="absolute right-16 bottom-12" transition:fade={{ duration: 160 }}>
            <TvPill primary icon={skipLabel ? ChevronsRight : SkipForward} label={prompt} onclick={skipLabel ? onSkip : onNextEpisode} />
        </div>
    {/if}

    {#if visible && tracksOpen}
        <div class="pointer-events-auto absolute right-16 bottom-12">
            <TrackPanel options={tracks} onClose={() => onTracksOpenChange(false)} />
        </div>
    {/if}
</div>

<style>
    .scrim {
        background: linear-gradient(to top, rgb(0 0 0 / 0.82), rgb(0 0 0 / 0.32) 32%, transparent 56%);
    }

    .scrim.dim {
        background: linear-gradient(to top, rgb(0 0 0 / 0.5), rgb(0 0 0 / 0.4) 60%, rgb(0 0 0 / 0.25));
    }

    .scrim,
    .controls {
        opacity: 0;
        transition:
            opacity 260ms ease,
            translate 260ms ease-out;
    }

    .controls {
        translate: 0 16px;
    }

    .shown {
        opacity: 1;
        translate: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .scrim,
        .controls {
            transition: none;
        }
    }
</style>
