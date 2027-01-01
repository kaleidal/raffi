<script lang="ts">
    import { onDestroy, onMount, untrack } from "svelte";
    import { router } from "../../lib/stores/router";
    import PlayerChrome from "../../components/player/chrome/PlayerChrome.svelte";
    import type { PlayerControlsProps } from "../../components/player/chrome/PlayerControls.svelte";
    import MiniPlayerControls from "../../components/player/MiniPlayerControls.svelte";
    import SeekFeedback from "../../components/player/SeekFeedback.svelte";
    import PlayPauseFeedback from "../../components/player/PlayPauseFeedback.svelte";
    import ShapeLoader from "../../components/common/loading/ShapeLoader.svelte";
    import PlayerVideo from "./components/PlayerVideo.svelte";
    import SubtitleCues from "./components/SubtitleCues.svelte";
    import { useLoadingScreen } from "./components/loading/loadingScreen.svelte";
    import type { Problem } from "./components/loading/PlayerProblem.svelte";
    import PlayerErrorModal from "../../components/player/modals/PlayerErrorModal.svelte";
    import { flushPendingLibraryProgress } from "../../lib/db/db";
    import { miniPlayerOnMinimize } from "../../lib/stores/playbackPreferences";
    import { playOnTv } from "../../lib/tvLink/remote/playOnTv";
    import { tvs } from "../../lib/tvLink/remote/tvs";
    import { openExternal } from "../../lib/shell/openExternal";
    import { isWeb } from "../../lib/shell/platform";
    import { reopenStreamsOnReturn } from "../meta/streamLogic";
    import { selectedStream } from "../meta/metaState";

    import {
        isPlaying,
        loading,
        loadingStage,
        loadingDetails,
        loadingProgress,
        playbackBuffering,
        showCanvas,
        currentTime,
        duration,
        volume,
        controlsVisible,
        showSkipIntro,
        seekFeedback,
        showError,
        errorMessage,
        errorDetails,
        audioTracks,
        subtitleTracks,
        sessionData,
        pendingSeek,
        hasStarted as hasStartedStore,
        currentChapter,
        resetPlayerState,
    } from "./playerState";

    import * as Session from "./session/videoSession";
    import * as Controls from "./controls/playerControls";
    import * as Chapters from "./chapters/chapters";
    import * as Discord from "./integrations/discord";
    import { followMediaSession } from "./integrations/systemMediaControls.svelte";
    import { createPlaybackReporting } from "./integrations/playbackReporting";
    import { persistControlsPinned, readControlsPinned } from "./controls/playerPreferences";
    import { createSeekTimeline } from "./controls/seekTimeline.svelte";
    import { createAutocrop } from "./components/video/autocrop.svelte";
    import { pictureAspect as pictureAspectOf } from "./components/video/videoFit";
    import { hasNextEpisode as seriesHasNextEpisode } from "./controls/playerNextEpisode";
    import { createNextEpisodeFlow } from "./controls/nextEpisodeFlow";
    import { createPlayerActions } from "./controls/playerActions";
    import { isSamePlaybackSource } from "./session/prefetch/nextEpisodePrefetch";
    import { captureResumeFrame } from "./session/resumeFrame";
    import { createCuePositioning } from "./subtitles/cuePositioning.svelte";
    import { PlayerMedia } from "./lifecycle/playerMedia.svelte";
    import { createMiniPlayer } from "./lifecycle/miniPlayer.svelte";
    import { createPlaybackEvents } from "./lifecycle/playbackEvents";
    import { createPlayerSession, type PlayerRoute } from "./lifecycle/playerSession";
    import type { Chapter } from "./types";

    let {
        videoSrc = null,
        embedSrc = null,
        fileIdx = null,
        metaData = null,
        startTime = 0,
        season = null,
        episode = null,
        streamAvailability = null,
    }: Partial<PlayerRoute> = $props();

    const imdbID = untrack(() => metaData?.meta?.imdb_id || null);
    const DESKTOP_DOWNLOAD_URL = "https://raffi.al/#download";

    const media = new PlayerMedia();
    let playerContainer = $state<HTMLDivElement>();
    let controlsPanel = $state<HTMLDivElement | null>(null);
    let hasStarted = $state(false);
    let introDbChapters = $state.raw<Chapter[]>([]);
    let skipButtonLabel = $state("Skip Intro");
    let isTearingDown = false;
    let resumeFrame = $state.raw<string | null>(null);
    let videoSize = $state.raw<{ width: number; height: number } | null>(null);
    let clipEditorOpen = $state(false);
    let tracksOpen = $state(false);
    let controlsPinned = $state(readControlsPinned());
    let playPauseFeedback = $state.raw<{ type: "play" | "pause"; id: number } | null>(null);
    let playPauseFeedbackTimeout: ReturnType<typeof setTimeout> | null = null;

    const hasNextEpisode = $derived(seriesHasNextEpisode(metaData, season, episode));
    const bingeNextSupported = $derived(metaData?.meta?.type === "series" && Boolean($selectedStream?.behaviorHints?.bingeGroup));
    const nextEpisodePrefetchWindow = $derived(Chapters.getNextEpisodePrefetchWindow($duration, $sessionData, introDbChapters));
    const nextEpisodeHighlighted = $derived($currentChapter?.kind === "outro");
    const controlsManager = $derived(Controls.createControlsManager(playerContainer ?? null, media.video ?? null));
    const effectiveChapterMarkers = $derived(Chapters.getEffectiveChapterSegments($sessionData, introDbChapters));

    const mediaContext = () => ({ metaData, season, episode });
    const reporting = createPlaybackReporting({ imdbId: imdbID, hasStarted: () => hasStarted, getMediaContext: mediaContext });
    const { stopTrakt } = reporting;

    let fullscreenExited = false;
    const leaveFullscreen = async () => {
        if (fullscreenExited) return;
        fullscreenExited = true;
        await Controls.exitFullscreen();
    };

    const handleClose = async () => {
        miniPlayer.exit();
        if (imdbID) void flushPendingLibraryProgress(imdbID);
        stopTrakt();
        await leaveFullscreen();
        void session.cancelLoad();
        if (!router.back()) router.navigate("home");
    };

    const returnToStreams = () => {
        reopenStreamsOnReturn(imdbID);
        void handleClose();
    };

    const continueOnTv = async () => {
        if (!metaData || !imdbID) return;
        const { type, name } = metaData.meta;
        const sent = await playOnTv(
            { imdbId: imdbID, mediaType: type === "series" ? "series" : "movie", name, season: season ?? 0, episode: episode ?? 0 },
            { time: $currentTime, duration: $duration },
        );
        if (sent) await handleClose();
    };

    const holdFrame = () => {
        resumeFrame = hasStarted ? captureResumeFrame(media.video, media.canvas, resumeFrame) : null;
    };

    const seekToTime = (targetTime: number) => {
        const { video, canvas } = media;
        if (!video) return;
        holdFrame();
        Session.performSeek({
            targetTime,
            duration: $duration,
            videoElem: video,
            captureFrame: () => Session.captureFrame(video, canvas ?? null),
            onAfterSeek: () => {
                if (hasStarted) Discord.updateDiscordActivity(metaData, season, episode, $duration, $currentTime, $isPlaying);
            },
            setPendingSeek: pendingSeek.set,
            setCurrentTime: currentTime.set,
            setShowCanvas: showCanvas.set,
            hasPlaybackController: Boolean(media.controller),
        });
    };

    const togglePlayWithFeedback = () => {
        const video = media.video;
        if (!video) return;
        if (playPauseFeedbackTimeout) clearTimeout(playPauseFeedbackTimeout);
        playPauseFeedback = { type: video.paused ? "play" : "pause", id: Date.now() };
        playPauseFeedbackTimeout = setTimeout(() => (playPauseFeedback = null), 450);
        controlsManager.togglePlay(controlsVisible.set);
    };

    const togglePlaybackFromMiniPlayer = () => {
        const video = media.video;
        if (!video) return;
        if (video.paused) void video.play();
        else video.pause();
    };

    const nextEpisode = createNextEpisodeFlow({
        imdbId: imdbID,
        getIdleVideo: () => media.idle(),
        reportProgress: reporting.reportProgress,
        getVideoSrc: () => videoSrc,
        setCurrentVideoSrc: (value) => (media.src = value),
        chapters: {
            getMetaData: () => metaData,
            getIntroDbChapters: () => introDbChapters,
            prepareSeek: (time) => media.controller?.prepareSeek(time),
            isBingeSupported: () => bingeNextSupported,
            hasNextEpisode: () => hasNextEpisode,
            getPrefetchWindow: () => nextEpisodePrefetchWindow,
            seekTo: seekToTime,
            setSkipLabel: (label) => (skipButtonLabel = label),
        },
    });
    const { playNext: handleNextEpisodeClick, chapters: chapterAutomation } = nextEpisode;

    const session = createPlayerSession({
        media,
        route: () => ({ videoSrc, embedSrc, fileIdx, metaData, startTime, season, episode, streamAvailability }),
        redirect: (src) => (videoSrc = src),
        imdbId: imdbID,
        prefetch: nextEpisode.prefetch,
        hasStarted: () => hasStarted,
        setHasStarted: (value) => (hasStarted = value),
        setIntroDbChapters: (chapters) => (introDbChapters = chapters),
        dropFrame: () => (resumeFrame = null),
        resetForNewSource: () => {
            introDbChapters = [];
            skipButtonLabel = "Skip Intro";
            hasStarted = false;
            chapterAutomation.reset();
        },
        cancelNextEpisode: handleNextEpisodeClick.cancel,
        close: () => void handleClose(),
    });
    const { health: playbackHealth, embed: embedPlayback, transitions } = session;
    const healthPromptVisible = playbackHealth.promptVisible;
    const availabilityNoticeVisible = session.preflight.noticeVisible;

    const actions = createPlayerActions({
        getVideoElem: () => media.video,
        getVideoSrc: () => videoSrc,
        loadVideo: (src) => (src === media.src ? transitions.reload() : session.loadVideo(src)),
        handleClose,
        getPlaybackController: () => media.controller,
    });

    const playbackEvents = createPlaybackEvents({
        getVideo: () => media.video,
        isTearingDown: () => isTearingDown,
        getMediaContext: mediaContext,
        hasStarted: () => hasStarted,
        onStarted: (video) => {
            hasStarted = true;
            videoSize = video.videoHeight ? { width: video.videoWidth, height: video.videoHeight } : null;
        },
        reporting,
        chapters: chapterAutomation,
        stopTorrentPolling: session.stopTorrentPolling,
        health: playbackHealth,
        guard: session.guard,
        holdFrame,
        reload: transitions.reload,
    });

    const miniPlayer = createMiniPlayer({
        isEnabled: () => $miniPlayerOnMinimize && $router.page === "player",
        hasPlayback: () => Boolean(videoSrc && !$showError),
        isPlaying: () => $isPlaying,
    });

    const cues = createCuePositioning({
        getContainer: () => playerContainer,
        getPanel: () => controlsPanel,
        isControlsVisible: () => $controlsVisible,
    });

    const seekTimeline = createSeekTimeline({
        getVideo: () => media.video,
        getPreviewSource: () => ($sessionData?.isDirectHttp ? $sessionData.sourceUrl : null),
    });

    const autocrop = createAutocrop({ getPreview: () => seekTimeline.preview, getDuration: () => $duration });
    const pictureAspect = $derived(videoSize && pictureAspectOf(videoSize, autocrop.rect));

    const seekWithMediaKeys = (time: number) => seekToTime(Math.max(0, Math.min(time, $duration)));
    followMediaSession({
        getMediaContext: mediaContext,
        getControls: () => ({
            togglePlay: togglePlayWithFeedback,
            seekTo: seekWithMediaKeys,
            seekBy: (seconds) => seekWithMediaKeys($currentTime + seconds),
            nextEpisode: hasNextEpisode ? handleNextEpisodeClick : null,
        }),
    });

    const downloadDesktop = () => void openExternal(DESKTOP_DOWNLOAD_URL);

    const problem = $derived.by((): Problem | null => {
        if ($availabilityNoticeVisible) {
            const dashboard = streamAvailability?.dashboardUrl;
            return {
                title: "Not available on demand",
                details: `${streamAvailability?.providerLabel || "Your debrid provider"} is still preparing this source. Check your dashboard, then try again once it's cached.`,
                actions: [
                    { label: "Back to Streams", run: returnToStreams },
                    ...(dashboard ? [{ label: "Open Dashboard", external: true, run: () => void openExternal(dashboard) }] : []),
                ],
            };
        }
        if (!$showError || hasStarted) return null;
        return {
            title: $errorMessage || "Playback stopped",
            details: $errorDetails,
            actions: [
                { label: "Try Again", run: () => session.retry(actions.onErrorRetry) },
                { label: "Back to Streams", run: actions.onErrorBack },
            ],
            onDownloadDesktop: isWeb ? downloadDesktop : undefined,
        };
    });

    useLoadingScreen({
        onClose: handleClose,
        get loading() {
            return $loading && !miniPlayer.active;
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
        get frame() {
            return resumeFrame;
        },
        get stage() {
            return $loadingStage;
        },
        get details() {
            return $loadingDetails;
        },
        get progress() {
            return $loadingProgress;
        },
        get problem() {
            return miniPlayer.active ? null : problem;
        },
    });

    const chromeControls: PlayerControlsProps | null = $derived(
        embedSrc
            ? null
            : {
                  isPlaying: $isPlaying,
                  duration: $duration,
                  currentTime: $currentTime,
                  pendingSeek: $pendingSeek,
                  volume: $volume,
                  chapterMarkers: effectiveChapterMarkers,
                  seekPreview: seekTimeline.preview,
                  buffered: seekTimeline.buffered,
                  visible: $controlsVisible,
                  videoSrc,
                  canDownload: Boolean(metaData),
                  tracks: {
                      audio: $audioTracks,
                      subtitles: $subtitleTracks,
                      onSelectAudio: actions.onAudioSelect,
                      onSelectSubtitle: actions.onSubtitleSelect,
                      subtitleTools: {
                          delay: actions.subtitleDelay(),
                          onDelayChange: actions.onSubtitleDelayChange,
                          onUpload: actions.onSubtitleUpload,
                      },
                  },
                  tracksOpen,
                  onTracksOpenChange: (open) => (tracksOpen = open),
                  togglePlay: togglePlayWithFeedback,
                  onSeekInput: (time) => controlsManager.onSeekInput(time, pendingSeek.set),
                  onSeekChange: (time) => controlsManager.onSeekChange(time, seekToTime),
                  onVolumeChange: (value) => controlsManager.onVolumeChange(value, volume.set),
                  onContinueOnTv: $tvs.length && hasStarted && imdbID ? continueOnTv : undefined,
                  toggleFullscreen: () => void controlsManager.toggleFullscreen(),
                  onClipEditorOpenChange: (open) => (clipEditorOpen = open),
                  pinned: controlsPinned,
                  onTogglePin: () => persistControlsPinned((controlsPinned = !controlsPinned)),
              },
    );

    $effect.pre(() => {
        hasStartedStore.set(hasStarted);
    });

    $effect(() => {
        controlsManager.setPinned(clipEditorOpen || tracksOpen || controlsPinned, controlsVisible.set);
    });

    $effect(() => {
        if (media.video) media.video.muted = false;
    });

    $effect(() => {
        if ($loading && !hasStarted) resumeFrame = null;
    });

    $effect(() => {
        if (!$showError) return;
        Discord.clearDiscordActivity();
        loading.set(false);
        loadingStage.set("");
        loadingDetails.set("");
        loadingProgress.set(null);
        playbackBuffering.set(false);
    });

    $effect(() => {
        if ($availabilityNoticeVisible) Discord.clearDiscordActivity();
    });

    $effect(() => {
        const src = embedSrc;
        if (src) untrack(() => transitions.toEmbed(src));
    });

    $effect(() => {
        if (!videoSrc || isSamePlaybackSource(videoSrc, fileIdx, media.src, media.fileIdx)) return;
        const source = { src: videoSrc, fileIdx };
        untrack(() => session.preflight.request(source));
    });

    onMount(() => {
        resetPlayerState();
        return playbackEvents.watchMetadata();
    });

    onDestroy(() => {
        isTearingDown = true;
        if (imdbID) void flushPendingLibraryProgress(imdbID);
        stopTrakt();
        void leaveFullscreen();
        if (playPauseFeedbackTimeout) clearTimeout(playPauseFeedbackTimeout);
        session.dispose();
        resetPlayerState();
    });
</script>

<svelte:window
    onmessage={embedPlayback.handleMessage}
    onmousemove={(event) => controlsManager.handleMouseMove(controlsVisible.set, Boolean(controlsPanel?.contains(event.target as Node)))}
    onkeydown={(e) =>
        controlsManager.handleKeydown(e, $currentTime, $duration, $volume, seekToTime, volume.set, seekFeedback.set, togglePlayWithFeedback)}
/>

<div
    class="group fixed inset-0 z-100 h-full w-full overflow-hidden bg-black {$controlsVisible ? 'cursor-default' : 'cursor-none'}"
    bind:this={playerContainer}
    onmouseleave={() => controlsManager.resetHideTimer(controlsVisible.set)}
    role="presentation"
>
    <div class="h-full w-full">
        {#if embedSrc}
            <iframe
                src={embedSrc}
                title={metaData?.meta?.name || "Embedded player"}
                class="h-full w-full bg-black {$controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'}"
                allow="autoplay *; fullscreen *; encrypted-media *; picture-in-picture *"
                allowfullscreen
                referrerpolicy="no-referrer"
                onload={embedPlayback.loaded}
            ></iframe>
        {:else}
            <PlayerVideo
                bind:videoA={media.surfaceA}
                bind:videoB={media.surfaceB}
                activeSurface={media.activeSurface}
                bind:canvasElem={media.canvas}
                crop={autocrop.rect}
                showCanvas={$showCanvas}
                onTimeUpdate={() => {
                    playbackEvents.timeUpdate();
                    seekTimeline.refreshBuffered();
                }}
                onProgress={seekTimeline.refreshBuffered}
                onPlay={playbackEvents.play}
                onPause={playbackEvents.pause}
                onEnded={playbackEvents.ended}
                onClick={() => !miniPlayer.active && togglePlayWithFeedback()}
                onWaiting={playbackEvents.waiting}
                onPlaying={playbackEvents.playing}
                onCanPlay={playbackEvents.canPlay}
                onError={session.guard.handleVideoError}
            />
        {/if}
    </div>

    {#if !embedSrc}
        <SubtitleCues video={media.video} offset={cues.offset} />
    {/if}

    {#if playPauseFeedback && !embedSrc}
        <PlayPauseFeedback type={playPauseFeedback.type} id={playPauseFeedback.id} />
    {/if}

    {#if miniPlayer.active && !embedSrc}
        <MiniPlayerControls
            currentTime={$currentTime}
            duration={$duration}
            pendingSeek={$pendingSeek}
            loading={$loading}
            isPlaying={$isPlaying}
            onTogglePlayback={togglePlaybackFromMiniPlayer}
            onSeekInput={(time) => controlsManager.onSeekInput(time, pendingSeek.set)}
            onSeekChange={(time) => controlsManager.onSeekChange(time, seekToTime)}
        />
    {/if}

    {#if $seekFeedback && !embedSrc}
        <SeekFeedback type={$seekFeedback.type} id={$seekFeedback.id} />
    {/if}

    {#if $playbackBuffering && !$loading && !miniPlayer.active && !embedSrc}
        <div class="pointer-events-none absolute inset-0 z-40 flex items-center justify-center" aria-label="Buffering">
            <ShapeLoader size="44px" class="opacity-80" />
        </div>
    {/if}

    {#if !$loading && !miniPlayer.active}
        <PlayerChrome
            visible={$controlsVisible}
            {metaData}
            {season}
            {episode}
            skipLabel={$showSkipIntro ? skipButtonLabel : null}
            onSkip={() => Chapters.skipChapter($currentChapter, seekToTime)}
            {hasNextEpisode}
            {nextEpisodeHighlighted}
            onNextEpisode={handleNextEpisodeClick}
            showHealthPrompt={$healthPromptVisible}
            onChooseAnotherStream={() => {
                playbackHealth.dismiss();
                returnToStreams();
            }}
            onKeepWatching={playbackHealth.dismiss}
            onClose={handleClose}
            {pictureAspect}
            panelOpen={clipEditorOpen || tracksOpen}
            bind:panel={controlsPanel}
            controls={chromeControls}
        />
    {/if}

    {#if $showError && (hasStarted || miniPlayer.active)}
        <PlayerErrorModal
            errorMessage={$errorMessage}
            errorDetails={$errorDetails}
            onRetry={actions.onErrorRetry}
            onBack={actions.onErrorBack}
            onDownloadDesktop={downloadDesktop}
        />
    {/if}
</div>
