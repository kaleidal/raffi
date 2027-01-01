<script lang="ts">
    import { watchStatus } from "../../../components/meta/modals/streams/episodeDetails";
    import { episodeCode, findEpisode } from "../../../lib/library/episodes";
    import type { ShowResponse } from "../../../lib/library/types/meta_types";
    import type { ProgressMap } from "../../../lib/library/types/progress";
    import { streamFailureMessage } from "../metaState";
    import type { EpisodeRef } from "../types";

    let {
        metaData,
        selectedEpisode,
        progressMap,
    }: { metaData: ShowResponse; selectedEpisode: EpisodeRef | null; progressMap: ProgressMap } = $props();

    let failedPicture = $state<string | null>(null);

    const meta = $derived(metaData.meta);
    const episode = $derived(selectedEpisode && findEpisode(metaData, selectedEpisode.season, selectedEpisode.episode));
    const status = $derived(watchStatus(metaData, episode, progressMap));
    const picture = $derived(episode?.thumbnail && failedPicture !== episode.thumbnail ? episode.thumbnail : meta.background);
    const details = $derived([episode ? episodeCode(episode.season, episode.episode) : meta.year, status.note].filter(Boolean).join(" · "));
    const description = $derived(episode ? (episode.description ?? episode.overview) : meta.description);
</script>

<div class="absolute top-14 left-16 w-[400px]">
    <div class="relative aspect-video overflow-hidden rounded-[18px] bg-ink/8">
        {#if picture}
            <img src={picture} alt="" class="h-full w-full object-cover" onerror={() => (failedPicture = picture)} />
        {/if}
        {#if status.progress !== null}
            <div class="absolute inset-x-4 bottom-4 h-1 overflow-hidden rounded-full bg-white/28">
                <div class="h-full rounded-full bg-accent" style="width: {status.progress * 100}%"></div>
            </div>
        {/if}
    </div>
    <h1 class="mt-6 line-clamp-2 text-[28px] leading-tight font-semibold text-balance">{episode?.name || meta.name}</h1>
    {#if details}
        <p class="mt-2 text-[19px] text-ink/70">{details}</p>
    {/if}
    {#if description}
        <p class="mt-4 line-clamp-4 text-[17px] leading-[1.5] text-pretty text-ink/70">{description}</p>
    {/if}
    {#if $streamFailureMessage}
        <p class="mt-5 text-[17px] leading-[1.5] text-pretty text-danger">{$streamFailureMessage}</p>
    {/if}
</div>
