<script lang="ts">
    import type { Episode } from "../../../lib/library/types/meta_types";
    import type { ProgressMap } from "../../../lib/library/types/progress";
    import { itemsInView, TITLE_EDGE, trackShift } from "../../../lib/tv/stage/layout";
    import { getProgress } from "../progressLogic";
    import TvEpisodeCard from "./TvEpisodeCard.svelte";

    let {
        episodes,
        progressMap,
        column,
        focused,
        onSelect,
    }: {
        episodes: Episode[];
        progressMap: ProgressMap;
        column: number;
        focused: boolean;
        onSelect: (index: number) => void;
    } = $props();

    const shift = $derived(trackShift("wide", episodes.length, column, TITLE_EDGE));
</script>

<div class="track absolute top-[484px] left-16 h-[196px]" style="transform: translateX({-shift}px)">
    {#each itemsInView("wide", episodes, shift) as { item, index } (item.episode)}
        <TvEpisodeCard
            episode={item}
            progress={getProgress(progressMap, `${item.season}:${item.episode}`)}
            {index}
            selected={focused && index === column}
            onSelect={() => onSelect(index)}
        />
    {/each}
</div>

<style>
    .track {
        transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
        will-change: transform;
        animation: appear 200ms ease both;
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .track {
            transition: none;
        }
    }
</style>
