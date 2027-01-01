<script lang="ts">
    import { episodeCode, findEpisode } from "../../../../lib/library/episodes";
    import type { ShowResponse } from "../../../../lib/library/types/meta_types";

    let {
        metaData,
        season,
        episode,
        expanded,
    }: {
        metaData: ShowResponse | null;
        season: number | null;
        episode: number | null;
        /** Adds the title's logo and what it's about, for when there's time to read. */
        expanded: boolean;
    } = $props();

    let logoFailed = $state(false);

    const meta = $derived(metaData?.meta ?? null);
    const current = $derived(findEpisode(metaData, season, episode));
    const code = $derived(current && episodeCode(current.season, current.episode ?? current.number));
    const description = $derived(current?.description ?? current?.overview ?? meta?.description ?? "");
    const showLogo = $derived(expanded && Boolean(meta?.logo) && !logoFailed);
</script>

{#if meta}
    <div class="flex min-w-0 flex-col items-start">
        {#if showLogo}
            <img
                src={meta.logo}
                alt={meta.name}
                class="mb-5 max-h-28 max-w-[460px] object-contain object-left-bottom"
                onerror={() => (logoFailed = true)}
            />
        {/if}
        {#if current || !showLogo}
            <p class="max-w-full truncate text-[26px] leading-tight font-semibold">{current?.name || meta.name}</p>
        {/if}
        {#if code}
            <p class="mt-1 text-[19px] text-ink/70">{showLogo ? code : `${meta.name} · ${code}`}</p>
        {/if}
        {#if expanded && description}
            <p class="mt-3 line-clamp-2 max-w-[640px] text-[17px] leading-[1.45] text-pretty text-ink/70">{description}</p>
        {/if}
    </div>
{/if}
