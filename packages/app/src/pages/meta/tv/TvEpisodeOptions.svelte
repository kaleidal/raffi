<script lang="ts">
    import { Check, CheckCheck, CircleX, ListVideo, Play, Trash } from "@lucide/svelte";
    import TvOptions, { type TvOption } from "../../../components/tv/controls/TvOptions.svelte";
    import type { Episode } from "../../../lib/library/types/meta_types";
    import { contextEpisode, progressMap } from "../metaState";
    import * as ProgressLogic from "../progressLogic";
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
        const progress = ProgressLogic.getProgress($progressMap, `${target.season}:${target.episode}`);
        const mark = (change: (imdbId: string) => Promise<void>) => () => {
            contextEpisode.set(target);
            void change(imdbId);
        };
        return [
            { label: "Play", icon: Play, run: () => onPlay(target) },
            { label: "Choose a source", icon: ListVideo, run: () => onChooseSource(target) },
            progress?.watched
                ? { label: "Mark as unwatched", icon: CircleX, run: mark(ProgressLogic.handleContextMarkUnwatched) }
                : { label: "Mark as watched", icon: Check, run: mark(ProgressLogic.handleContextMarkWatched) },
            { label: "Mark season as watched", icon: CheckCheck, run: mark(ProgressLogic.handleContextMarkSeasonWatched) },
            { label: "Mark season as unwatched", icon: CircleX, run: mark(ProgressLogic.handleContextMarkSeasonUnwatched) },
            ...(progress && !progress.watched && progress.time > 0
                ? [{ label: "Forget progress", icon: Trash, run: mark(ProgressLogic.handleContextResetProgress) }]
                : []),
        ];
    }
</script>

{#if episode}
    <TvOptions title={episode.name || `Episode ${episode.episode}`} options={optionsFor(episode)} onClose={() => (episode = null)} />
{/if}
