<script lang="ts">
    import { fade, scale } from "svelte/transition";
    import type { ShowResponse } from "../../../../lib/library/types/meta_types";
    import { episodeLine } from "../../../../lib/library/episodes";
    import { isTvPlatform } from "../../../../lib/shell/platform";
    import AmbientBackdrop from "../../../../components/common/ambient/AmbientBackdrop.svelte";
    import { fullscreenPortal } from "../../../../components/common/portal";
    import ShapeLoader from "../../../../components/common/loading/ShapeLoader.svelte";
    import PlayerBackButton from "../../../../components/player/chrome/PlayerBackButton.svelte";
    import LoadingLogo from "./LoadingLogo.svelte";
    import PlayerProblem, { type Problem } from "./PlayerProblem.svelte";

    let {
        loading,
        onClose,
        metaData,
        season,
        episode,
        stage = "",
        details = "",
        progress = null,
        frame = null,
        problem = null,
    }: {
        loading: boolean;
        onClose: () => void;
        metaData: ShowResponse | null;
        season: number | null;
        episode: number | null;
        stage?: string;
        details?: string;
        progress?: number | null;
        /** The picture playback stopped on, shown instead of the title while it picks up again. */
        frame?: string | null;
        /** What keeps the video from playing, with the ways out of it. */
        problem?: Problem | null;
    } = $props();

    const SLOW_AFTER_MS = 3000;
    const HAND_OVER = { delay: 160, duration: 320 };

    let slow = $state(false);

    const meta = $derived(metaData?.meta ?? null);
    const resuming = $derived(Boolean(frame) && !problem);
    const line = $derived(episodeLine(metaData, season, episode));
    const fill = $derived(progress === null ? null : Math.max(0, Math.min(1, progress)));

    $effect(() => {
        if (!loading || problem) return;
        const timer = setTimeout(() => (slow = true), SLOW_AFTER_MS);
        return () => {
            clearTimeout(timer);
            slow = false;
        };
    });
</script>

{#if loading || problem}
    <div
        use:fullscreenPortal
        class="fixed inset-0 z-[200] overflow-hidden bg-canvas text-ink scheme-dark"
        role={problem ? "alert" : "status"}
        aria-busy={!problem}
        aria-label={problem ? problem.title : stage || "Loading video"}
        in:fade={{ duration: 280 }}
        out:fade={HAND_OVER}
    >
        {#if resuming}
            <img src={frame} alt="" class="absolute inset-0 h-full w-full object-cover opacity-90" />
            <div class="absolute right-0 bottom-0 p-[clamp(24px,3vw,48px)]">
                <ShapeLoader size="48px" />
            </div>
        {:else}
            <AmbientBackdrop src={meta?.background ?? meta?.poster} even />
            <div class="absolute inset-0 flex flex-col items-center justify-center gap-[clamp(22px,4.2vmin,44px)] px-6" out:scale|global={{ ...HAND_OVER, start: 1.06 }}>
                {#if meta}
                    <LoadingLogo logo={meta.logo} name={meta.name} progress={problem ? 1 : fill} />
                {/if}
                {#if problem}
                    <PlayerProblem {problem} />
                {:else}
                    <div class="relative flex w-full flex-col items-center text-center">
                        {#if line}
                            <p class="max-w-full truncate text-[clamp(17px,1.72vw,28px)] font-medium text-ink/70">{line}</p>
                        {/if}
                        {#if slow && stage}
                            <p class="absolute top-full pt-2 text-[clamp(14px,1.4vw,20px)] text-ink/45" in:fade={{ duration: 300 }}>{stage}</p>
                        {/if}
                    </div>
                {/if}
            </div>
        {/if}

        {#if !isTvPlatform}
            <div class="chrome-back absolute z-10">
                <PlayerBackButton onclick={onClose} />
            </div>
        {/if}

        {#if details}
            <span class="sr-only">{details}</span>
        {/if}
    </div>
{/if}

<style>
    .chrome-back {
        top: clamp(18px, 2.6vw, 48px);
        left: clamp(20px, 3.4vw, 64px);
    }
</style>
