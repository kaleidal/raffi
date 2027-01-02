<script lang="ts">
    import { Ban, Cast, Check, CheckCircle, CircleX, Play, Playlist, Trash } from "../../../lib/icons";
    import ContextMenu, { type MenuItem } from "../../../components/common/menu/ContextMenu.svelte";
    import { tvs } from "../../../lib/tvLink/remote/tvs";
    import { episodeMenu, progressMap } from "../metaState";
    import { getProgress, markEpisode, markSeason } from "../progressLogic";
    import type { EpisodeRef } from "../types";

    let {
        imdbId,
        onPlay,
        onPlayOnTv,
        onChooseSource,
    }: {
        imdbId: string;
        onPlay: (episode: EpisodeRef) => void;
        onPlayOnTv: (episode: EpisodeRef) => void;
        onChooseSource: (episode: EpisodeRef) => void;
    } = $props();

    function itemsFor(episode: EpisodeRef): MenuItem[] {
        const progress = getProgress($progressMap, `${episode.season}:${episode.episode}`);
        return [
            { label: "Watch", icon: Play, run: () => onPlay(episode) },
            ...($tvs.length ? [{ label: "Play on TV", icon: Cast, run: () => onPlayOnTv(episode) }] : []),
            { label: "Choose Source", icon: Playlist, run: () => onChooseSource(episode) },
            progress?.watched
                ? { label: "Mark as Unwatched", icon: CircleX, run: () => void markEpisode(imdbId, episode, false) }
                : { label: "Mark as Watched", icon: Check, run: () => void markEpisode(imdbId, episode, true) },
            { label: "Mark Season as Watched", icon: CheckCircle, run: () => void markSeason(imdbId, episode.season, true) },
            { label: "Mark Season as Unwatched", icon: Ban, run: () => void markSeason(imdbId, episode.season, false) },
            ...(progress && !progress.watched && progress.time > 0
                ? [{ label: "Reset Progress", icon: Trash, danger: true, run: () => void markEpisode(imdbId, episode, false) }]
                : []),
        ];
    }
</script>

{#if $episodeMenu}
    <ContextMenu
        x={$episodeMenu.x}
        y={$episodeMenu.y}
        items={itemsFor($episodeMenu.episode)}
        onClose={() => episodeMenu.set(null)}
    />
{/if}
