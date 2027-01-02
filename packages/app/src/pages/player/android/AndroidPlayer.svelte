<script lang="ts">
    import { onDestroy, tick, untrack } from "svelte";
    import { get } from "svelte/store";
    import ShapeLoader from "../../../components/common/loading/ShapeLoader.svelte";
    import { flushPendingLibraryProgress } from "../../../lib/db/db";
    import { episodeLine, findEpisode } from "../../../lib/library/episodes";
    import type { ShowResponse } from "../../../lib/library/types/meta_types";
    import { localMode } from "../../../lib/stores/authStore";
    import { autoSkipIntros } from "../../../lib/stores/playbackPreferences";
    import { router } from "../../../lib/stores/router";
    import { onBack } from "../../../lib/android/back";
    import { isTvPlatform } from "../../../lib/shell/platform";
    import { moveFocusTo } from "../../../lib/tv/navigation/spatialNavigation";
    import { attachPlayer, reportPlayer, reportTracks } from "../../../lib/tvLink/tv/nowPlaying";
    import * as NavigationLogic from "../../meta/navigationLogic";
    import * as ProgressLogic from "../../meta/progressLogic";
    import { progressMap, selectedStream } from "../../meta/metaState";
    import { reopenStreamsOnReturn } from "../../meta/streamLogic";
    import * as Chapters from "../chapters/chapters";
    import * as IntroDb from "../chapters/introdb";
    import { useLoadingScreen } from "../components/loading/loadingScreen.svelte";
    import type { Problem } from "../components/loading/PlayerProblem.svelte";
    import { loadingDetails, loadingProgress, loadingStage } from "../playerState";
    import { createTraktScrobbler } from "../integrations/traktScrobbleManager";
    import type { StreamAvailabilityHint } from "../../../lib/streams/types";
    import { isStatusClip, notReadyProblem } from "../session/health/statusClip";
    import * as Subtitles from "../subtitles/subtitles";
    import type { Chapter } from "../types";
    import AndroidPlayerControls from "./AndroidPlayerControls.svelte";
    import TvPlayerControls from "./tv/TvPlayerControls.svelte";
    import type AndroidSeekBar from "./AndroidSeekBar.svelte";
    import { createNativePlayback, explainNativeError, type NativePlaybackState } from "./nativePlayback";
    import { createLimboTorrentStream } from "./limboTorrent";
    import { claimPlayerKeys } from "./playerKeys";
    import { TrackChoices } from "./trackChoices.svelte";

    let {
        videoSrc = null,
        embedSrc = null,
        metaData = null,
        startTime = 0,
        season = null,
        episode = null,
        fileIdx = null,
        streamAvailability = null,
    }: {
        videoSrc?: string | null;
        embedSrc?: string | null;
        metaData?: ShowResponse | null;
        startTime?: number;
        season?: number | null;
        episode?: number | null;
        fileIdx?: number | null;
        streamAvailability?: StreamAvailabilityHint | null;
    } = $props();

    const CONTROLS_HIDE_MS = 4000;
    const INTRO_DB_STARTUP_BUDGET_MS = 1500;

    const Controls = isTvPlatform ? TvPlayerControls : AndroidPlayerControls;

    const playback = createNativePlayback();
    const torrent = createLimboTorrentStream();
    const { state: playbackState, error } = playback;
    const tracks = new TrackChoices(playback);

    let sessionKey: string | null = null;
    let sessionRun = 0;
    let sourceError = $state<{ title: string; details: string } | null>(null);
    /** The debrid service answered with a clip saying the video isn't there yet. */
    let notReady = $state(false);
    let hasStarted = $state(false);
    /** Until the new source is handed over, the player still reports on the last one. */
    let handedOver = false;
    let ended = false;
    let playRequested = false;
    let introDbChapters = $state.raw<Chapter[]>([]);
    let lastAutoSkip: number | null = null;
    let controlsVisible = $state(false);
    let scrubbing = false;
    let tracksOpen = $state(false);
    let fit = $state<"contain" | "cover">("contain");
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let seekBar = $state<AndroidSeekBar | null>(null);
    let seekElement = $state<HTMLDivElement | null>(null);
    let controls = $state<ReturnType<typeof Controls> | null>(null);
    let controlsPanel = $state<HTMLDivElement | null>(null);

    const imdbID = $derived(metaData?.meta?.imdb_id ?? null);
    const isSeries = $derived(metaData?.meta?.type === "series");
    const episodeInfo = $derived(findEpisode(metaData, season, episode));
    const title = $derived(metaData?.meta?.name ?? "Raffi");
    const subtitle = $derived(episodeLine(metaData, season, episode));

    const chapterState = $derived(
        Chapters.checkChapters($playbackState.position, null, $playbackState.duration, metaData, introDbChapters),
    );
    const chapterMarkers = $derived(Chapters.getEffectiveChapterSegments(null, introDbChapters));
    const hasNextEpisode = $derived(isSeries && Boolean(episodeInfo) && metaData?.meta?.videos?.at(-1) !== episodeInfo);
    const nextEpisodeHighlighted = $derived(hasNextEpisode && chapterState.currentChapter?.kind === "outro");
    const skipLabel = $derived(chapterState.showSkipIntro ? chapterState.skipButtonLabel : null);

    const unsupportedReason = $derived(unsupportedSource(videoSrc, embedSrc));
    const blockingError = $derived(
        unsupportedReason
            ? { title: "This stream can't play on this device", details: unsupportedReason }
            : sourceError ?? ($error ? { title: "Playback stopped", details: explainNativeError($error) } : null),
    );
    const problem = $derived.by((): Problem | null => {
        if (notReady) return notReadyProblem(streamAvailability, returnToStreams);
        return (
            blockingError && {
                ...blockingError,
                actions: [
                    { label: "Try Again", run: retry },
                    { label: "Back to Streams", run: returnToStreams },
                ],
            }
        );
    });
    /** Nothing measurable happens until the stream's server has answered. */
    const loadingFill = $derived($loadingProgress ?? ($playbackState.duration > 0 ? $playbackState.readiness : null));

    useLoadingScreen({
        onClose: close,
        get loading() {
            return !hasStarted;
        },
        get metaData() {
            return metaData;
        },
        get season() {
            return season;
        },
        get episode() {
            return episode;
        },
        get stage() {
            return $loadingStage;
        },
        get details() {
            return $loadingDetails;
        },
        get progress() {
            return loadingFill;
        },
        get problem() {
            return problem;
        },
    });

    const playbackKey = $derived([videoSrc, embedSrc, fileIdx, season, episode].join("|"));

    $effect(() => {
        if (!hasStarted) return;
        const chapter = chapterState.currentChapter;
        untrack(() => autoSkip(chapter));
    });

    $effect(() => tracks.applySubtitlePreference());

    $effect(() => {
        $playbackState.playWhenReady;
        playback.setCaptionInset(
            controlsVisible && controlsPanel ? 1 - controlsPanel.getBoundingClientRect().top / innerHeight : 0,
        );
    });

    $effect(() => {
        const key = playbackKey;
        untrack(() => void startSession(key));
    });

    $effect(() => {
        const current = $playbackState;
        untrack(() => followPlayback(current));
    });

    if (isTvPlatform) {
        onDestroy(
            attachPlayer({
                pause: playback.pause,
                resume: playback.play,
                seek: playback.seek,
                next: () => void playNextEpisode(),
                stop: close,
                finish,
                selectAudio: tracks.selectAudio,
                selectSubtitle: tracks.selectSubtitle,
            }),
        );

        $effect(() =>
            reportPlayer({
                status: problem ? "failed" : hasStarted ? "playing" : "starting",
                title,
                subtitle,
                artwork: episodeInfo?.thumbnail ?? metaData?.meta?.background ?? null,
                paused: hasStarted && !$playbackState.playWhenReady,
                advancing: $playbackState.playing,
                position: $playbackState.position,
                duration: $playbackState.duration,
                hasNext: hasNextEpisode,
            }),
        );

        $effect(() => reportTracks(tracks.audio, tracks.subtitles));
    }

    function unsupportedSource(source: string | null, embed: string | null) {
        if (embed) return "This source opens a provider's web player. Pick another stream.";
        if (!source) return "This stream has no playable link.";
        return null;
    }

    const createScrobbler = () =>
        createTraktScrobbler({
            isLocalMode: () => get(localMode),
            getImdbId: () => imdbID,
            getHasStarted: () => hasStarted,
            getMediaType: () => (isSeries ? "episode" : "movie"),
            getSeasonEpisode: () => ({ season, episode }),
            getProgress: () => {
                const { position, duration } = playback.current();
                return duration > 0 ? Math.min(100, (position / duration) * 100) : 0;
            },
        });

    let traktScrobbler = createScrobbler();

    const introDbFor = (meta: ShowResponse | null, requestedSeason: number | null, requestedEpisode: number | null) =>
        meta?.meta?.type === "series"
            ? IntroDb.fetchIntroDbChapters(meta.meta.imdb_id, requestedSeason, requestedEpisode).catch(() => [])
            : Promise.resolve([]);

    async function startSession(key: string, resumeAt = startTime) {
        if (key === sessionKey) return;
        sessionKey = key;
        const run = ++sessionRun;

        stopScrobbling();
        traktScrobbler = createScrobbler();
        playback.pause();
        handedOver = false;
        notReady = false;
        hasStarted = false;
        ended = false;
        playRequested = false;
        introDbChapters = [];
        tracks.reset();
        lastAutoSkip = null;
        sourceError = null;
        hideControls();
        torrent.close();
        loadingStage.set("");
        loadingDetails.set("");
        loadingProgress.set(null);
        const source = videoSrc;
        if (!source || unsupportedSource(source, embedSrc)) return;

        const request = introDbFor(metaData, season, episode);
        const playable = source.startsWith("magnet:") ? await openTorrent(source, run) : source;
        if (!playable || run !== sessionRun) return;

        const early = await Promise.race([
            request,
            new Promise<null>((resolve) => setTimeout(() => resolve(null), INTRO_DB_STARTUP_BUDGET_MS)),
        ]);
        if (run !== sessionRun) return;
        if (early === null) {
            void request.then((chapters) => {
                if (run === sessionRun) introDbChapters = chapters;
            });
        }
        introDbChapters = early ?? [];

        const begin = Chapters.getStartupSkipTarget(
            resumeAt,
            Chapters.getEffectiveChapterSegments(null, introDbChapters),
            get(autoSkipIntros),
        );
        playback.load(playable, begin, subtitle ? `${title} ${subtitle}` : title);
        handedOver = true;
        void Subtitles.fetchAddonSubtitles(metaData, season, episode).then((list) => {
            if (run === sessionRun) tracks.addonSubtitles = list;
        });
    }

    async function openTorrent(magnet: string, run: number) {
        const stream = get(selectedStream);
        const name = stream?.behaviorHints?.filename?.trim() || stream?.title?.trim() || stream?.name?.trim() || null;
        try {
            return await torrent.open(magnet, fileIdx, name);
        } catch (failure) {
            if (run === sessionRun) {
                sourceError = {
                    title: "Couldn't start this torrent",
                    details: failure instanceof Error ? failure.message : "Limbo couldn't stream this torrent.",
                };
            }
            return null;
        }
    }

    function followPlayback(current: NativePlaybackState) {
        if (!handedOver || notReady) return;
        if (!hasStarted) {
            if (isStatusClip(streamAvailability, metaData, current.duration)) {
                notReady = true;
                playback.pause();
                return;
            }
            if (!current.playing) return;
            hasStarted = true;
        }
        if (imdbID && current.duration > 0) {
            void ProgressLogic.handleProgress(current.position, current.duration, imdbID, true);
        }
        if (current.playWhenReady !== playRequested) {
            playRequested = current.playWhenReady;
            void traktScrobbler.send(playRequested ? "start" : "pause");
            if (!playRequested) showPlayButton();
        }
        if (current.ended && !ended) {
            ended = true;
            stopScrobbling();
            if (hasNextEpisode) void playNextEpisode();
            else close();
        }
    }

    function autoSkip(chapter: Chapter | null) {
        if (!Chapters.shouldAutoSkipChapter(chapter, $autoSkipIntros) || lastAutoSkip === chapter.startTime) return;
        lastAutoSkip = chapter.startTime;
        playback.seek(Chapters.skipLandingTime(chapter));
    }

    function stopScrobbling() {
        if (hasStarted && !traktScrobbler.isStopSent()) void traktScrobbler.send("stop", true);
    }

    function finish() {
        if (imdbID) void flushPendingLibraryProgress(imdbID);
        stopScrobbling();
    }

    function close() {
        finish();
        if (!router.back()) router.navigate("home");
    }

    function returnToStreams() {
        reopenStreamsOnReturn(imdbID);
        close();
    }

    function retry() {
        const resumeAt = hasStarted ? playback.current().position : startTime;
        sessionKey = null;
        void startSession(playbackKey, resumeAt);
    }

    async function playNextEpisode() {
        if (!imdbID) return;
        stopScrobbling();
        await NavigationLogic.handleNextEpisode(imdbID, get(progressMap));
    }

    function skipChapter() {
        Chapters.skipChapter(chapterState.currentChapter, playback.seek);
    }

    function scheduleHide() {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            if (playback.current().playWhenReady && !scrubbing && !tracksOpen) hideControls();
            else scheduleHide();
        }, CONTROLS_HIDE_MS);
    }

    async function showControls(focusTarget?: () => HTMLElement | null) {
        controlsVisible = true;
        scheduleHide();
        if (!focusTarget) return;
        await tick();
        const target = focusTarget();
        if (target) moveFocusTo(target);
    }

    function hideControls() {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = null;
        controlsVisible = false;
    }

    function toggleFit() {
        fit = fit === "contain" ? "cover" : "contain";
        playback.setFit(fit);
    }

    async function startScrubbing(rightward: boolean) {
        await showControls(() => seekElement);
        seekBar?.nudge(rightward);
    }

    const showPlayButton = () => void showControls(() => controls?.playButton() ?? null);

    const releaseKeys = claimPlayerKeys(playback, {
        isListening: () => hasStarted && !tracksOpen && !blockingError,
        controlsShown: () => controlsVisible,
        keepControls: scheduleHide,
        showControls: () => void showControls(),
        showPlayButton,
        scrub: (rightward) => void startScrubbing(rightward),
        takePrompt() {
            if (skipLabel) skipChapter();
            else if (nextEpisodeHighlighted) void playNextEpisode();
            else return false;
            return true;
        },
    });

    const removeBackHandler = onBack(() => {
        if (tracksOpen) tracksOpen = false;
        else if (controlsVisible && hasStarted && !blockingError) hideControls();
        else close();
        return true;
    });

    onDestroy(() => {
        releaseKeys();
        removeBackHandler();
        if (hideTimer) clearTimeout(hideTimer);
        playback.destroy();
        torrent.close();
    });
</script>

<svelte:window onpointerdown={() => controlsVisible && scheduleHide()} />

<div class="fixed inset-0">
    {#if !isTvPlatform && hasStarted && !blockingError}
        <button
            class="absolute inset-0"
            aria-label={controlsVisible ? "Hide controls" : "Show controls"}
            onclick={() => (controlsVisible ? hideControls() : showControls())}
        ></button>
    {/if}

    {#if hasStarted && $playbackState.buffering && !blockingError}
        <div class="absolute inset-0 flex items-center justify-center">
            <ShapeLoader size="44px" class="opacity-80" />
        </div>
    {/if}

    {#if hasStarted && !blockingError}
        <Controls
            bind:this={controls}
            bind:seekBar
            bind:seekElement
            bind:panel={controlsPanel}
            visible={controlsVisible}
            playback={$playbackState}
            {metaData}
            {season}
            {episode}
            chapters={chapterMarkers}
            {skipLabel}
            {hasNextEpisode}
            {nextEpisodeHighlighted}
            {fit}
            onToggle={playback.toggle}
            onSeek={playback.seek}
            onScrubbingChange={(value) => (scrubbing = value)}
            onClose={close}
            onSkip={skipChapter}
            onNextEpisode={() => void playNextEpisode()}
            tracks={{
                audio: tracks.audio,
                subtitles: tracks.subtitles,
                onSelectAudio: tracks.selectAudio,
                onSelectSubtitle: tracks.selectSubtitle,
            }}
            {tracksOpen}
            onTracksOpenChange={(open) => (tracksOpen = open)}
            onToggleFit={toggleFit}
        />
    {/if}
</div>
