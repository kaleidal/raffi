<script lang="ts">
    import { untrack } from "svelte";
    import { smallBackdrop } from "../../../lib/library/artwork";
    import { isTvPlatform } from "../../../lib/shell/platform";
    import { isRemoteBusy } from "../../../lib/tv/remoteActivity";
    import { AmbientCanvas, type AmbientSource } from "./ambientCanvas";

    /** TVs redraw the whole screen for every step of the glow, so it waits for the remote and moves at 30 steps a second. */
    const pacing = isTvPlatform ? { minStepMs: 30, isPaused: isRemoteBusy } : undefined;

    let {
        src,
        live = false,
        fill = false,
        hero = false,
        even = false,
    }: {
        src: string | ImageData | null | undefined;
        /** `src` is a stream of frames from moving video, which the glow follows closely. */
        live?: boolean;
        fill?: boolean;
        /** Lights the page from a hero at its top, which fades into the glow instead of into the page colour. */
        hero?: boolean;
        /** Spreads the glow evenly over its whole container, without fading into the page colour. */
        even?: boolean;
    } = $props();

    let glow = $state.raw<AmbientCanvas>();
    let visible = $state(false);
    let request = 0;

    function mountGlow(canvas: HTMLCanvasElement) {
        glow = new AmbientCanvas(canvas, pacing);
        return { destroy: () => glow?.destroy() };
    }

    function show(source: AmbientSource, isLive: boolean) {
        glow!.show(source, isLive, !visible);
        visible = true;
    }

    $effect(() => {
        const next = src;
        const isLive = live;
        if (!glow) return;
        untrack(() => {
            const current = ++request;
            if (!next) {
                visible = false;
                return;
            }
            if (typeof next !== "string") return show(next, isLive);
            const image = new Image();
            image.decoding = "async";
            image.src = smallBackdrop(next);
            image.decode().then(
                () => current === request && show(image, isLive),
                () => {},
            );
        });
    });
</script>

<div class="ambient pointer-events-none inset-x-0 top-0 overflow-hidden" class:fill class:hero class:even aria-hidden="true">
    <canvas use:mountGlow class="ambient-glow" class:visible></canvas>
    {#if !even}
        <div class="ambient-shade absolute inset-0"></div>
    {/if}
</div>

<style>
    .ambient {
        position: absolute;
        height: min(100dvh, 1100px);
    }

    .ambient.fill {
        position: fixed;
        height: 100dvh;
    }

    .ambient.even {
        height: 100%;
    }

    .ambient-shade {
        background: linear-gradient(
            to bottom,
            color-mix(in oklab, var(--raffi-canvas) 20%, transparent),
            color-mix(in oklab, var(--raffi-canvas) 70%, transparent) 50%,
            var(--raffi-canvas)
        );
    }

    .fill .ambient-shade {
        background: linear-gradient(
            to bottom,
            var(--raffi-canvas),
            color-mix(in oklab, var(--raffi-canvas) 55%, transparent) 40%,
            color-mix(in oklab, var(--raffi-canvas) 40%, transparent)
        );
    }

    .hero .ambient-shade {
        background: linear-gradient(
            to bottom,
            transparent 30%,
            color-mix(in oklab, var(--raffi-canvas) 45%, transparent) 70%,
            color-mix(in oklab, var(--raffi-canvas) 75%, transparent)
        );
    }

    .ambient-glow {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        opacity: 0;
        transition: opacity 900ms ease;
    }

    .ambient-glow.visible {
        opacity: 0.55;
    }

    .hero .ambient-glow.visible {
        opacity: 0.9;
    }

    :global(:root[data-theme="light"]) .ambient-glow.visible {
        opacity: 0.35;
    }

    :global(:root[data-theme="light"]) .even .ambient-glow.visible {
        opacity: 0.55;
    }

    :global(:root[data-theme="light"]) .hero .ambient-glow.visible {
        opacity: 0.6;
    }
</style>
