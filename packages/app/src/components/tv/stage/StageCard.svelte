<script lang="ts">
    import PosterImage from "../../home/sections/PosterImage.svelte";
    import { cardLeft, cardSize } from "../../../lib/tv/stage/layout";
    import { isTile, type CardShape, type StageCard } from "../../../lib/tv/stage/types";

    let {
        item,
        shape,
        index,
        selected,
        onSelect,
    }: { item: StageCard; shape: CardShape; index: number; selected: boolean; onSelect: () => void } = $props();

    const size = $derived(cardSize(shape));
    const title = $derived(isTile(item) ? null : item);
    const progress = $derived(title?.watching?.progress ?? null);
</script>

<button
    data-own-focus
    data-tv-autofocus={selected || undefined}
    class="tv-ring absolute top-0 rounded-xl text-left"
    style="left: {cardLeft(shape, index)}px; width: {size.width}px; height: {size.height}px"
    aria-label={item.name}
    onclick={onSelect}
>
    {#if isTile(item)}
        <span class="flex h-full items-center justify-center rounded-xl bg-ink/9 text-ink/70">
            <item.icon size={34} />
        </span>
    {:else}
        <PosterImage src={item.image} title={item.name} alt="" loading="eager" />
    {/if}
    {#if shape === "wide"}
        <span class="absolute inset-0 flex flex-col justify-end gap-2.5 rounded-xl bg-linear-to-t from-black/80 to-transparent to-62% p-3.5 pb-2.5">
            {#if item.logo}
                <img src={item.logo} alt="" class="max-h-11 max-w-[118px] self-start object-contain object-left-bottom" />
            {:else}
                <span class="truncate text-base font-semibold">{item.name}</span>
            {/if}
            {#if progress !== null}
                <span class="h-[3px] overflow-hidden rounded-full bg-ink/28">
                    <span class="block h-full rounded-full bg-accent" style="width: {progress * 100}%"></span>
                </span>
            {/if}
        </span>
    {/if}
</button>
