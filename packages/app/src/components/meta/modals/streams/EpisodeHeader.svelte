<script lang="ts">
    import { episodeCode, findEpisode } from "../../../../lib/library/episodes";
    import type { ShowResponse } from "../../../../lib/library/types/meta_types";
    import type { ProgressMap } from "../../../../lib/library/types/progress";
    import type { EpisodeRef } from "../../../../pages/meta/types";
    import { watchStatus } from "./episodeDetails";

    let {
        metaData,
        selectedEpisode,
        progressMap,
    }: { metaData: ShowResponse; selectedEpisode: EpisodeRef | null; progressMap: ProgressMap } = $props();

    let failedArtwork = $state<string | null>(null);

    const meta = $derived(metaData.meta);
    const episode = $derived(selectedEpisode && findEpisode(metaData, selectedEpisode.season, selectedEpisode.episode));
    const status = $derived(watchStatus(metaData, episode, progressMap));
    const artwork = $derived(episode?.thumbnail || meta.background || meta.poster);
    const label = $derived(episode ? episodeCode(episode.season, episode.episode) : (meta.year ?? ""));
    const details = $derived([label, status.note].filter(Boolean).join(" · "));
</script>

<div class="flex min-w-0 items-center gap-4">
    <div class="relative aspect-video w-[clamp(112px,9vw,156px)] shrink-0 overflow-hidden rounded-xl bg-ink/8">
        {#if artwork && failedArtwork !== artwork}
            <img src={artwork} alt="" class="h-full w-full object-cover" onerror={() => (failedArtwork = artwork)} />
        {/if}
        {#if status.progress !== null}
            <div class="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-white/25">
                <div class="h-full rounded-full bg-accent" style="width: {status.progress * 100}%"></div>
            </div>
        {/if}
    </div>
    <div class="min-w-0">
        <h2 class="truncate text-[clamp(20px,1.5vw,26px)] leading-tight font-semibold text-ink">{episode?.name || meta.name}</h2>
        {#if details}
            <p class="mt-1 text-sm text-ink/55 tabular-nums">{details}</p>
        {/if}
    </div>
</div>
