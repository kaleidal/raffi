<script lang="ts">
    import { itemsInView, rowHeight, trackShift } from "../../../lib/tv/stage/layout";
    import type { CardRow } from "../../../lib/tv/stage/types";
    import StageCard from "./StageCard.svelte";

    let {
        row,
        top,
        column,
        active,
        passed,
        onSelect,
    }: {
        row: CardRow;
        top: number;
        column: number;
        active: boolean;
        /** The selection has moved on to a row below this one. */
        passed: boolean;
        onSelect: (index: number) => void;
    } = $props();

    const shift = $derived(trackShift(row.shape, row.items.length, column));
</script>

<section class={["row absolute right-0 left-[116px]", { active, passed }]} style="top: {top}px; height: {rowHeight(row.shape)}px">
    <h2 class="h-[34px] text-xl font-semibold">{row.title}</h2>
    <div class="track relative" style="transform: translateX({-shift}px)">
        {#each itemsInView(row.shape, row.items, shift) as { item, index } (item.key)}
            <StageCard {item} shape={row.shape} {index} selected={active && index === column} onSelect={() => onSelect(index)} />
        {/each}
    </div>
</section>

<style>
    .row {
        /* Cards that have gone past the start stay out from under the menu. */
        clip-path: inset(-20px 0 -20px -10px);
        transition: opacity 220ms;
    }

    .row.passed {
        opacity: 0;
    }

    h2 {
        opacity: 0.55;
        transition: opacity 200ms;
    }

    .active h2 {
        opacity: 1;
    }

    .track {
        transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
        will-change: transform;
    }

    @media (prefers-reduced-motion: reduce) {
        .row,
        .track {
            transition: none;
        }
    }
</style>
