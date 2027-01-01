<script lang="ts">
    import type { Snippet } from "svelte";
    import type { Meta } from "../../../lib/library/types/meta_types";
    import { readableRuntime } from "../../../lib/utils/time";

    let {
        meta,
        seasons,
        roomy,
        children,
    }: {
        meta: Meta;
        seasons: number;
        /** Nothing sits below, so the title takes the whole height of the screen. */
        roomy: boolean;
        children: Snippet;
    } = $props();

    let logoFailed = $state(false);

    const facts = $derived(
        [
            meta.releaseInfo || meta.year,
            seasons > 0 ? `${seasons} ${seasons === 1 ? "season" : "seasons"}` : readableRuntime(meta.runtime),
            (meta.genres ?? meta.genre)?.slice(0, 3).join(", "),
            meta.imdbRating && `${meta.imdbRating} IMDb`,
        ]
            .filter(Boolean)
            .join(" · "),
    );
</script>

<div class={["absolute left-16 flex w-[640px] flex-col items-start", roomy ? "bottom-16" : "top-14 h-[336px]"]}>
    {#if meta.logo && !logoFailed}
        <img
            src={meta.logo}
            alt={meta.name}
            class="object-contain object-left {roomy ? 'max-h-44 max-w-[520px]' : 'max-h-28 max-w-[440px]'}"
            onerror={() => (logoFailed = true)}
        />
    {:else}
        <h1 class="line-clamp-2 text-[44px] leading-tight font-semibold text-balance">{meta.name}</h1>
    {/if}
    <p class="mt-5 text-lg font-medium text-ink/86">{facts}</p>
    {#if meta.description}
        <p class="mt-3 line-clamp-3 max-w-[580px] text-[17px] leading-[1.5] text-pretty text-ink/72">{meta.description}</p>
    {/if}
    <div class="flex gap-3.5 {roomy ? 'mt-8' : 'mt-auto'}">
        {@render children()}
    </div>
</div>
