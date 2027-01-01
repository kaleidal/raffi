<script lang="ts">
    import { fade } from "svelte/transition";
    import { ChevronLeft } from "@lucide/svelte";
    import AmbientBackdrop from "../../../components/common/ambient/AmbientBackdrop.svelte";
    import EpisodeGrid from "../../../components/meta/EpisodeGrid.svelte";
    import SeasonSelector from "../../../components/meta/SeasonSelector.svelte";
    import type { ShowResponse } from "../../../lib/library/types/meta_types";
    import { router } from "../../../lib/stores/router";
    import {
        backgroundFailed,
        currentSeason,
        lastWatched,
        logoFailed,
        progressMap,
        seasons,
        seasonsArray,
        startingPlayback,
    } from "../metaState";
    import * as ProgressLogic from "../progressLogic";
    import type { EpisodeRef } from "../types";
    import MetaBackground from "./MetaBackground.svelte";
    import MetaHero from "./MetaHero.svelte";

    let {
        metaData,
        onPlay,
        onChooseSource,
        onPlayOnTv,
    }: {
        metaData: ShowResponse;
        onPlay: (episode: EpisodeRef) => void;
        onChooseSource: (episode: EpisodeRef) => void;
        onPlayOnTv: (episode: EpisodeRef) => void;
    } = $props();
</script>

<div class="relative flex-1 bg-canvas" in:fade={{ duration: 300 }}>
    <AmbientBackdrop src={metaData.meta.background} fill />
    <div class="relative w-full scheme-dark">
        <div class="meta-backdrop pointer-events-none absolute inset-0 bg-canvas">
            <div class="meta-picture absolute inset-0">
                <MetaBackground background={metaData.meta.background} bind:backgroundFailed={$backgroundFailed} />
            </div>
        </div>

        <button
            class="absolute top-[clamp(24px,3vw,50px)] left-[clamp(24px,3vw,50px)] z-50 rounded-full bg-ink/10 p-[clamp(12px,1vw,16px)] backdrop-blur-md transition-colors duration-200 hover:bg-ink/20"
            onclick={() => router.navigate("home")}
            aria-label="Back to Home"
        >
            <ChevronLeft size={30} strokeWidth={2} />
        </button>

        <div
            class="meta-hero relative z-10 flex w-full flex-col items-stretch justify-between gap-[clamp(28px,3vw,50px)] px-[clamp(32px,6vw,72px)] py-[clamp(72px,10vh,120px)] xl:min-h-[720px] xl:flex-row xl:px-[9.2vw] xl:pt-[14.8vw] xl:pb-[9.2vw]"
            class:peek-episodes={metaData.meta.type === "series"}
        >
            <div
                class="flex min-h-[clamp(460px,58vh,620px)] w-full flex-col items-start justify-between gap-[clamp(28px,2.6vw,44px)] xl:min-h-0 xl:w-[40vw]"
            >
                <MetaHero
                    {metaData}
                    progressMap={$progressMap}
                    lastWatched={$lastWatched}
                    seasons={$seasons}
                    logoFailed={$logoFailed}
                    starting={$startingPlayback}
                    onLogoError={() => logoFailed.set(true)}
                    {onPlay}
                    {onChooseSource}
                    {onPlayOnTv}
                />
            </div>
        </div>
    </div>

    {#if metaData.meta.type === "series"}
        <div class="relative w-full px-[clamp(32px,8.3vw,160px)] pt-2 pb-[clamp(32px,8.3vw,160px)]">
            <SeasonSelector seasonsArray={$seasonsArray} bind:currentSeason={$currentSeason} />
            <EpisodeGrid
                {metaData}
                currentSeason={$currentSeason}
                progressMap={$progressMap}
                onEpisodeClick={onPlay}
                onEpisodeContextMenu={(detail) => ProgressLogic.handleEpisodeContextMenu(detail.event, detail.episode)}
            />
        </div>
    {/if}
</div>

<style>
    .meta-picture {
        opacity: 0.6;
    }

    :global(:root[data-theme="light"]) .meta-picture {
        opacity: 0.85;
    }

    .meta-backdrop {
        --meta-fade: clamp(120px, 16vh, 180px);
        mask-image: linear-gradient(
            to top,
            transparent,
            rgb(0 0 0 / 0.1) calc(var(--meta-fade) * 0.15),
            rgb(0 0 0 / 0.35) calc(var(--meta-fade) * 0.38),
            rgb(0 0 0 / 0.65) calc(var(--meta-fade) * 0.62),
            rgb(0 0 0 / 0.9) calc(var(--meta-fade) * 0.85),
            black var(--meta-fade)
        );
    }

    .meta-hero {
        min-height: calc(100dvh - var(--episode-peek, 0px));
    }

    .meta-hero.peek-episodes {
        --episode-peek: clamp(84px, 11vh, 120px);
    }
</style>
