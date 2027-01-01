<script lang="ts">
    let {
        seasons,
        current,
        focused,
        onSelect,
    }: { seasons: number[]; current: number; focused: boolean; onSelect: (season: number) => void } = $props();

    let track: HTMLDivElement;

    $effect(() => {
        track.querySelector(`[data-season="${current}"]`)?.scrollIntoView({ inline: "center", block: "nearest" });
    });
</script>

<div bind:this={track} class="no-scrollbar absolute top-[424px] right-0 left-16 -ml-3.5 flex h-12 items-center gap-1 overflow-x-auto pr-16">
    {#each seasons as season (season)}
        <button
            data-season={season}
            data-own-focus
            data-tv-autofocus={(focused && season === current) || undefined}
            class="shrink-0 rounded-full px-3.5 py-1.5 text-xl font-semibold focus:bg-accent focus:text-on-accent {season === current
                ? 'text-ink'
                : 'text-ink/50'}"
            aria-pressed={season === current}
            onclick={() => onSelect(season)}
        >
            Season {season}
        </button>
    {/each}
</div>
