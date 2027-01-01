<script lang="ts">
    import { Check, CheckCheck, CircleX, ListVideo, Play, Trash } from "@lucide/svelte";
    import TvOptions, { type TvOption } from "../../../components/tv/controls/TvOptions.svelte";
    import type { Episode } from "../../../lib/library/types/meta_types";
    import { progressMap } from "../metaState";
    import { getProgress, markEpisode, markSeason } from "../progressLogic";
    import type { EpisodeRef } from "../types";

    let {
        episode = $bindable(),
        imdbId,
        onPlay,
        onChooseSource,
    }: {
        episode: Episode | null;
        imdbId: string;
        onPlay: (episode: EpisodeRef) => void;
        onChooseSource: (episode: EpisodeRef) => void;
    } = $props();

    function optionsFor(target: Episode): TvOption[] {
        const progress = getProgress($progressMap, `${target.season}:${target.episode}`);
        return [
            { label: "Play", icon: Play, run: () => onPlay(target) },
            { label: "Choose a source", icon: ListVideo, run: () => onChooseSource(target) },
            progress?.watched
                ? { label: "Mark as unwatched", icon: CircleX, run: () => void markEpisode(imdbId, target, false) }
                : { label: "Mark as watched", icon: Check, run: () => void markEpisode(imdbId, target, true) },
            { label: "Mark season as watched", icon: CheckCheck, run: () => void markSeason(imdbId, target.season, true) },
            { label: "Mark season as unwatched", icon: CircleX, run: () => void markSeason(imdbId, target.season, false) },
            ...(progress && !progress.watched && progress.time > 0
                ? [{ label: "Forget progress", icon: Trash, run: () => void markEpisode(imdbId, target, false) }]
                : []),
        ];
    }
</script>

{#if episode}
    <TvOptions title={episode.name || `Episode ${episode.episode}`} options={optionsFor(episode)} onClose={() => (episode = null)} />
{/if}
