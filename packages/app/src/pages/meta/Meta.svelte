<script lang="ts">
    import { onDestroy, onMount, untrack } from "svelte";
    import { onBack } from "../../lib/android/back";
    import { oneClickPlay } from "../../lib/stores/playbackPreferences";
    import { router } from "../../lib/stores/router";

    import EpisodeContextMenu from "../../components/meta/context_menus/EpisodeContextMenu.svelte";
    import PageLoading from "../../components/common/loading/PageLoading.svelte";
    import UnsupportedTitleModal from "../../components/meta/modals/UnsupportedTitleModal.svelte";
    import { ADDONS_CHANGED_EVENT } from "../../components/settings/addons/addonsShared";

    import MetaModals from "./components/MetaModals.svelte";
    import TitlePage from "./components/TitlePage.svelte";
    import TvTitle from "./tv/TvTitle.svelte";
    import { useLoadingScreen } from "../player/components/loading/loadingScreen.svelte";

    import {
        loadedMeta,
        metaData,
        metaLoadError,
        selectedEpisode,
        selectedAddon,
        startingPlayback,
        streamsPopupVisible,
        streamsToReopen,
        showEpisodeContextMenu,
        contextMenuPos,
        resetMetaState,
        contextEpisode,
    } from "./metaState";

    import * as DataLoader from "./dataLoader";
    import * as StreamLogic from "./streamLogic";
    import * as ProgressLogic from "./progressLogic";
    import { hydrateStreamFailures } from "./streamFailures";
    import type { EpisodeRef } from "./types";
    import { isTvPlatform } from "../../lib/shell/platform";
    import { playRequest } from "../../lib/tvLink/tv/nowPlaying";
    import { startPlayRequest, playOnTvFromHere } from "./remotePlayback";

    const imdbID = $derived($router.params.imdbId);
    const titleType = $derived($router.params.type || "movie");
    const expectedName = $derived($router.params.name || "");

    let addonsLoaded = $state(false);

    /** Opened by something that plays right away, so the page itself stays out of sight until playback needs an answer. */
    const openedToPlay = $playRequest !== null;

    const handleAddonsChanged = () => void DataLoader.loadAddons();

    onMount(async () => {
        resetMetaState();
        hydrateStreamFailures();
        await DataLoader.loadAddons();
        addonsLoaded = true;
        window.addEventListener(ADDONS_CHANGED_EVENT, handleAddonsChanged);
    });

    onDestroy(() => {
        streamsToReopen.set(null);
        playRequest.set(null);
        StreamLogic.closeStreamsPopup();
        DataLoader.cancelMetaDataLoad();
        window.removeEventListener(ADDONS_CHANGED_EVENT, handleAddonsChanged);
    });

    $effect(() => {
        const [id, type, name] = [imdbID, titleType, expectedName];
        if (!id) return;
        untrack(() => {
            StreamLogic.closeStreamsPopup();
            void DataLoader.loadMetaData(id, type, name);
        });
    });

    const unsupportedReason = $derived.by(() => {
        if ($metaLoadError) return $metaLoadError;
        if (!$loadedMeta || !$metaData) return null;
        if (!$metaData.meta?.background) return "This title is missing metadata.";
        if ($metaData.meta.type === "series" && !$metaData.meta.videos?.length) return "No episodes found for this series.";
        return null;
    });

    const starting = $derived(!unsupportedReason && ($startingPlayback || ($playRequest !== null && $oneClickPlay)));

    function cancelStart() {
        playRequest.set(null);
        StreamLogic.closeStreamsPopup();
        if (openedToPlay && !router.back()) router.navigate("home");
    }

    useLoadingScreen({
        onClose: cancelStart,
        stage: "Looking for a source",
        get loading() {
            return starting;
        },
        get metaData() {
            return $metaData;
        },
        get season() {
            return $selectedEpisode?.season ?? null;
        },
        get episode() {
            return $selectedEpisode?.episode ?? null;
        },
    });

    $effect(() => {
        if (!starting) return;
        return onBack(() => {
            cancelStart();
            return true;
        });
    });

    $effect(() => {
        const episode = $selectedEpisode;
        if ($selectedAddon && episode && $streamsPopupVisible) {
            untrack(() => StreamLogic.refreshStreamsForAddon(episode, imdbID));
        }
    });

    $effect(() => {
        const reopen = $streamsToReopen;
        if (reopen && $loadedMeta && reopen.imdbId === $metaData?.meta?.imdb_id && $selectedAddon) {
            untrack(() => {
                streamsToReopen.set(null);
                void StreamLogic.episodeClicked(reopen.episode, imdbID);
            });
        }
    });

    $effect(() => {
        const play = $playRequest;
        if (play && addonsLoaded && $loadedMeta && $metaData && play.title.imdbId === imdbID) {
            untrack(() => {
                playRequest.set(null);
                startPlayRequest(play);
            });
        }
    });

    const playEpisode = (episode: EpisodeRef) => StreamLogic.playBestStream(episode, imdbID);
    const chooseSource = (episode: EpisodeRef) => StreamLogic.episodeClicked(episode, imdbID);
    const sendToTv = (episode: EpisodeRef) => void playOnTvFromHere(episode, imdbID);
</script>

{#if starting && openedToPlay}
    <div class="h-dvh bg-canvas"></div>
{:else if $loadedMeta && $metaData && $metaData.meta}
    <div inert={starting}>
        {#if isTvPlatform}
            <TvTitle metaData={$metaData} onPlay={playEpisode} onChooseSource={chooseSource} />
        {:else}
            <TitlePage metaData={$metaData} onPlay={playEpisode} onChooseSource={chooseSource} onPlayOnTv={sendToTv} />
        {/if}
    </div>

    {#if unsupportedReason}
        <UnsupportedTitleModal
            message={unsupportedReason}
            onBack={() => router.navigate("home")}
            onRetry={() => window.location.reload()}
        />
    {/if}

    <MetaModals />

    {#if $showEpisodeContextMenu}
        <EpisodeContextMenu
            x={$contextMenuPos.x}
            y={$contextMenuPos.y}
            onClose={() => showEpisodeContextMenu.set(false)}
            onWatch={() => $contextEpisode && playEpisode($contextEpisode)}
            onChooseSource={() => $contextEpisode && chooseSource($contextEpisode)}
            onPlayOnTv={() => $contextEpisode && sendToTv($contextEpisode)}
            onMarkWatched={() => ProgressLogic.handleContextMarkWatched(imdbID)}
            onMarkUnwatched={() => ProgressLogic.handleContextMarkUnwatched(imdbID)}
            onResetProgress={() => ProgressLogic.handleContextResetProgress(imdbID)}
            onMarkSeasonWatched={() => ProgressLogic.handleContextMarkSeasonWatched(imdbID)}
            onMarkSeasonUnwatched={() => ProgressLogic.handleContextMarkSeasonUnwatched(imdbID)}
        />
    {/if}
{:else if unsupportedReason}
    <UnsupportedTitleModal
        message={unsupportedReason}
        onBack={() => router.navigate("home")}
        onRetry={() => window.location.reload()}
    />
{:else}
    <PageLoading />
{/if}
