<script lang="ts">
    import PlayerChrome from "../../../components/player/chrome/PlayerChrome.svelte";
    import type { PlayerControlsProps } from "../../../components/player/chrome/PlayerControls.svelte";
    import AndroidSeekBar from "./AndroidSeekBar.svelte";
    import type { AndroidControlsProps } from "./controlsProps";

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
        onClose,
        onSkip,
        onNextEpisode,
        tracks,
        tracksOpen,
        onTracksOpenChange,
        onToggleFit,
    }: AndroidControlsProps = $props();

    let scrubTime = $state<number | null>(null);

    export function playButton() {
        return panel?.querySelector<HTMLElement>(".player-play-button") ?? null;
    }

    const buffered = $derived(playback.duration > 0 ? [{ start: 0, end: playback.buffered }] : []);

    const controls: PlayerControlsProps = $derived({
        isPlaying: playback.playWhenReady,
        duration: playback.duration,
        currentTime: playback.position,
        pendingSeek: scrubTime,
        volume: 1,
        chapterMarkers: chapters,
        buffered,
        visible,
        canDownload: false,
        tracks,
        tracksOpen,
        onTracksOpenChange,
        objectFit: fit,
        togglePlay: onToggle,
        onSeekInput: () => {},
        onSeekChange: onSeek,
        onVolumeChange: () => {},
        toggleFullscreen: () => {},
        toggleObjectFit: onToggleFit,
    });

    function handleScrub(time: number | null) {
        scrubTime = time;
        onScrubbingChange(time !== null);
    }
</script>

<PlayerChrome
    {visible}
    {metaData}
    {season}
    {episode}
    {skipLabel}
    {onSkip}
    {hasNextEpisode}
    {nextEpisodeHighlighted}
    {onNextEpisode}
    {onClose}
    panelOpen={tracksOpen}
    bind:panel
    {controls}
>
    {#snippet seek()}
        <AndroidSeekBar
            bind:this={seekBar}
            bind:element={seekElement}
            time={playback.position}
            duration={playback.duration}
            {buffered}
            {chapters}
            onCommit={onSeek}
            onScrub={handleScrub}
        />
    {/snippet}
</PlayerChrome>
