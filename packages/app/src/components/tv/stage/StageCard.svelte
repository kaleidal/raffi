<script lang="ts">
    import PosterImage from "../../home/sections/PosterImage.svelte";
    import { cardLeft, cardSize } from "../../../lib/tv/stage/layout";
    import type { CardShape, StageItem } from "../../../lib/tv/stage/types";

    let {
        item,
        shape,
        index,
        selected,
        onSelect,
    }: { item: StageItem; shape: CardShape; index: number; selected: boolean; onSelect: () => void } = $props();

    const size = $derived(cardSize(shape));
    const progress = $derived(item.watching?.progress ?? null);
</script>

<button
    data-own-focus
    data-tv-autofocus={selected || undefined}
    class="tv-ring absolute top-0 rounded-xl text-left"
    style="left: {cardLeft(shape, index)}px; width: {size.width}px; height: {size.height}px"
    aria-label={item.title.name}
    onclick={onSelect}
>
    <PosterImage src={item.image} title={item.title.name} alt="" loading="eager" />
    {#if shape === "wide"}
        <span class="absolute inset-0 flex flex-col justify-end gap-2.5 rounded-xl bg-linear-to-t from-black/80 to-transparent to-62% p-3.5 pb-2.5">
            {#if item.logo}
                <img src={item.logo} alt="" class="max-h-11 max-w-[118px] self-start object-contain object-left-bottom" />
            {:else}
                <span class="truncate text-base font-semibold">{item.title.name}</span>
            {/if}
            {#if progress !== null}
                <span class="h-[3px] overflow-hidden rounded-full bg-ink/28">
                    <span class="block h-full rounded-full bg-accent" style="width: {progress * 100}%"></span>
                </span>
            {/if}
        </span>
    {/if}
</button>
