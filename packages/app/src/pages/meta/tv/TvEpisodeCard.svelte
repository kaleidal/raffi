<script lang="ts">
    import { Check } from "@lucide/svelte";
    import type { Episode } from "../../../lib/library/types/meta_types";
    import type { ProgressItem } from "../../../lib/library/types/progress";
    import { cardLeft, cardSize } from "../../../lib/tv/stage/layout";

    let {
        episode,
        progress,
        index,
        selected,
        onSelect,
    }: {
        episode: Episode;
        progress: ProgressItem | undefined;
        index: number;
        selected: boolean;
        onSelect: () => void;
    } = $props();

    const { width, height } = cardSize("wide");

    let pictureFailed = $state(false);

    const watched = $derived(Boolean(progress?.watched));
</script>

<button
    data-own-focus
    data-tv-autofocus={selected || undefined}
    class="group absolute top-0 text-left"
    style="left: {cardLeft('wide', index)}px; width: {width}px"
    aria-label="Episode {episode.episode}, {episode.name}"
    onclick={onSelect}
>
    <span class="picture relative block rounded-xl bg-surface" style="height: {height}px">
        {#if episode.thumbnail && !pictureFailed}
            <img
                src={episode.thumbnail}
                alt=""
                class="h-full w-full rounded-xl object-cover {watched ? 'opacity-45' : ''}"
                decoding="async"
                onerror={() => (pictureFailed = true)}
            />
        {/if}
        {#if watched}
            <span class="absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full bg-accent text-on-accent">
                <Check size={17} strokeWidth={2.5} />
            </span>
        {:else if progress && progress.time > 0 && progress.duration > 0}
            <span class="absolute inset-x-3.5 bottom-3 h-1 overflow-hidden rounded-full bg-white/28">
                <span class="block h-full rounded-full bg-accent" style="width: {(progress.time / progress.duration) * 100}%"></span>
            </span>
        {/if}
    </span>
    <span class="mt-3 flex gap-2.5 text-[17px] font-semibold {selected ? 'text-ink' : 'text-ink/70'}">
        <span class="text-ink/50 tabular-nums">{episode.episode}</span>
        <span class="truncate">{episode.name}</span>
    </span>
</button>

<style>
    .group:focus .picture::after {
        content: "";
        position: absolute;
        inset: -6px;
        border: 3px solid var(--raffi-accent);
        border-radius: 18px;
    }
</style>
