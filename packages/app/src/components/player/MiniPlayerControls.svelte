<script lang="ts">
    import ShapeLoader from "../common/loading/ShapeLoader.svelte";
    import PlayPauseIcon from "./PlayPauseIcon.svelte";
    import { pointerScrub, type ScrubPosition } from "../common/controls/pointerScrub";
    import { fractionToTime, timeToFraction } from "./seek/seekTrack";

    let {
        currentTime = 0,
        duration = 0,
        pendingSeek = null,
        loading = false,
        isPlaying = false,
        onSeekInput,
        onSeekChange,
        onTogglePlayback,
    }: {
        currentTime?: number;
        duration?: number;
        pendingSeek?: number | null;
        loading?: boolean;
        isPlaying?: boolean;
        onSeekInput: (time: number) => void;
        onSeekChange: (time: number) => void;
        onTogglePlayback: () => void;
    } = $props();

    let hovering = $state(false);

    const displayedTime = $derived(pendingSeek ?? currentTime);
    const fill = $derived(timeToFraction(displayedTime, duration));

    const timeAt = ({ ratio }: ScrubPosition) => fractionToTime(ratio, duration);
</script>

<div
    class="absolute inset-0 z-40"
    role="presentation"
    style="-webkit-app-region: drag"
    onmouseenter={() => {
        hovering = true;
    }}
    onmouseleave={() => {
        hovering = false;
    }}
>
    <div
        class={`absolute inset-0 bg-linear-to-t from-black/70 via-black/15 to-transparent transition-opacity duration-200 ${hovering ? "opacity-100" : "opacity-45"}`}
    ></div>

    {#if loading}
        <div class="absolute inset-0 flex items-center justify-center">
            <ShapeLoader size="40px" />
        </div>
    {/if}

    <div class="absolute inset-0 flex items-center justify-center">
        <button
            class={`mini-player-action pointer-events-auto h-15 w-15 transition-all duration-200 ${hovering ? "opacity-100 scale-100" : "opacity-0 scale-90 pointer-events-none"}`}
            onclick={(event) => {
                event.stopPropagation();
                onTogglePlayback();
            }}
            aria-label={isPlaying ? "Pause playback" : "Resume playback"}
            type="button"
        >
            <PlayPauseIcon playing={isPlaying} />
        </button>
    </div>

    <div class="pointer-events-auto absolute inset-x-0 bottom-0 px-3 pb-3">
        <div
            class="mini-player-action relative h-5 touch-none"
            role="slider"
            tabindex="-1"
            aria-label="Seek mini player"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={displayedTime}
            use:pointerScrub={{
                disabled: duration <= 0,
                onStart: (position) => onSeekInput(timeAt(position)),
                onMove: (position) => onSeekInput(timeAt(position)),
                onEnd: (position) => onSeekChange(timeAt(position)),
            }}
        >
            <div class="absolute inset-x-0 bottom-1 h-1 overflow-hidden rounded-full bg-ink/20">
                <div
                    class="absolute inset-0 origin-left bg-accent transition-transform duration-150"
                    style={`transform:scaleX(${fill})`}
                ></div>
            </div>
        </div>
    </div>
</div>

<style>
    .mini-player-action {
        -webkit-app-region: no-drag;
    }
</style>
