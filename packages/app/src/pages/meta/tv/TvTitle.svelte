<script lang="ts">
    import { onDestroy, tick, untrack } from "svelte";
    import { Film, ListVideo, Play, Plus } from "@lucide/svelte";
    import ListsPopup from "../../../components/meta/modals/ListsPopup.svelte";
    import TrailerModal from "../../../components/meta/modals/TrailerModal.svelte";
    import TvPill from "../../../components/tv/controls/TvPill.svelte";
    import StageArt from "../../../components/tv/stage/StageArt.svelte";
    import { topModal } from "../../../lib/android/layers";
    import { getPrimaryTrailerId } from "../../../lib/home/trailers";
    import { episodeCode } from "../../../lib/library/episodes";
    import type { Episode, ShowResponse } from "../../../lib/library/types/meta_types";
    import { watchHold } from "../../../lib/tv/navigation/holdOk";
    import { claimKeys } from "../../../lib/tv/navigation/keyClaims";
    import { getSeriesResumeEpisode } from "../episodeSelection";
    import { currentSeason, lastWatched, progressMap, seasonsArray, startingPlayback } from "../metaState";
    import { getProgress } from "../progressLogic";
    import type { EpisodeRef } from "../types";
    import TvEpisodeOptions from "./TvEpisodeOptions.svelte";
    import TvEpisodeRow from "./TvEpisodeRow.svelte";
    import TvSeasons from "./TvSeasons.svelte";
    import TvTitleInfo from "./TvTitleInfo.svelte";

    let {
        metaData,
        onPlay,
        onChooseSource,
    }: {
        metaData: ShowResponse;
        onPlay: (episode: EpisodeRef) => void;
        onChooseSource: (episode: EpisodeRef) => void;
    } = $props();

    type Zone = "buttons" | "seasons" | "episodes";

    const FILM: EpisodeRef = { season: 0, episode: 0 };

    let root: HTMLDivElement;
    let showLists = $state(false);
    let showTrailer = $state(false);
    let options = $state.raw<Episode | null>(null);

    const meta = $derived(metaData.meta);
    const isSeries = $derived(meta.type === "series");
    const trailerId = $derived(getPrimaryTrailerId(meta));
    const keyOf = ({ season, episode }: EpisodeRef) => `${season}:${episode}`;

    const upNext = $derived(
        isSeries ? getSeriesResumeEpisode(meta.videos, $lastWatched, getProgress($progressMap, keyOf($lastWatched))) : null,
    );
    const target = $derived(upNext ?? FILM);
    const started = $derived.by(() => {
        const progress = getProgress($progressMap, upNext ? keyOf(upNext) : undefined);
        return Boolean(progress && !progress.watched && progress.time > 0);
    });
    const buttons = $derived([
        {
            key: "play",
            label: [started ? "Resume" : "Play", upNext && episodeCode(upNext.season, upNext.episode)].filter(Boolean).join(" "),
            icon: Play,
            run: () => onPlay(target),
        },
        { key: "sources", label: "Sources", icon: ListVideo, run: () => onChooseSource(target) },
        { key: "lists", label: "Add to list", icon: Plus, run: () => (showLists = true) },
        ...(trailerId ? [{ key: "trailer", label: "Trailer", icon: Film, run: () => (showTrailer = true) }] : []),
    ]);
    const episodes = $derived(isSeries ? meta.videos.filter((video) => video.season === $currentSeason) : []);

    const startingColumn = (season: number) =>
        Math.max(0, untrack(() => episodes).findIndex((entry) => upNext?.season === season && entry.episode === upNext.episode));

    let zone = $state<Zone>("buttons");
    let button = $state(0);
    let column = $state(untrack(() => startingColumn($currentSeason)));

    const zones = $derived<Zone[]>(episodes.length > 0 ? ["buttons", "seasons", "episodes"] : ["buttons"]);

    $effect(() => {
        zone;
        button;
        column;
        $currentSeason;
        void tick().then(takeFocus);
    });

    function takeFocus() {
        if (!root || topModal()) return;
        root.querySelector<HTMLElement>("[data-tv-autofocus]")?.focus({ preventScroll: true });
    }

    function selectSeason(season: number) {
        currentSeason.set(season);
        column = startingColumn(season);
    }

    function stepAcross(by: number) {
        if (zone === "buttons") button = Math.max(0, Math.min(buttons.length - 1, button + by));
        else if (zone === "episodes") column = Math.max(0, Math.min(episodes.length - 1, column + by));
        else {
            const next = $seasonsArray[$seasonsArray.indexOf($currentSeason) + by];
            if (next !== undefined) selectSeason(next);
        }
    }

    function stepDown(by: number) {
        zone = zones[zones.indexOf(zone) + by] ?? zone;
    }

    const hasFocus = () => root.contains(document.activeElement);

    const hold = watchHold({
        canHold: () => hasFocus() && zone === "episodes",
        onPress: () => onPlay(episodes[column]),
        onHold: () => (options = episodes[column]),
    });

    const moves: Record<string, () => void> = {
        ArrowLeft: () => stepAcross(-1),
        ArrowRight: () => stepAcross(1),
        ArrowUp: () => stepDown(-1),
        ArrowDown: () => stepDown(1),
    };

    onDestroy(
        claimKeys((event) => {
            if (hold.claim(event)) return true;
            const move = moves[event.key];
            if (!move || topModal()) return false;
            if (hasFocus()) move();
            else takeFocus();
            return true;
        }),
    );
    onDestroy(hold.stop);
</script>

<div bind:this={root} class="relative h-dvh w-full overflow-clip bg-canvas scheme-dark select-none">
    <StageArt src={meta.background ?? meta.poster} featured={!isSeries} />

    <TvTitleInfo {meta} seasons={$seasonsArray.length} roomy={!isSeries}>
        {#each buttons as entry, index (entry.key)}
            <TvPill
                label={entry.label}
                icon={entry.icon}
                solid={index === 0}
                primary={index === 0}
                busy={index === 0 && $startingPlayback}
                autofocus={zone === "buttons" && index === button}
                onclick={entry.run}
            />
        {/each}
    </TvTitleInfo>

    {#if episodes.length > 0}
        <TvSeasons seasons={$seasonsArray} current={$currentSeason} focused={zone === "seasons"} onSelect={selectSeason} />
        {#key $currentSeason}
            <TvEpisodeRow
                {episodes}
                progressMap={$progressMap}
                {column}
                focused={zone === "episodes"}
                onSelect={(index) => onPlay(episodes[index])}
            />
        {/key}
    {/if}
</div>

<TvEpisodeOptions bind:episode={options} imdbId={meta.imdb_id} {onPlay} {onChooseSource} />
<ListsPopup bind:visible={showLists} imdbId={meta.imdb_id} type={meta.type} />
{#if trailerId}
    <TrailerModal bind:visible={showTrailer} ytId={trailerId} />
{/if}
