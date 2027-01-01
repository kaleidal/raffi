<script lang="ts">
    import { paintStage } from "../../../lib/tv/stage/paintStage";

    let { src, featured }: { src: string | null; featured: boolean } = $props();

    let layers: HTMLDivElement;
    let latest = 0;

    async function load(url: string) {
        const image = new Image();
        image.decoding = "async";
        image.src = url;
        await image.decode();
        return image;
    }

    async function show(url: string | null, asFeatured: boolean) {
        const turn = latest;
        const image = url ? await load(url).catch(() => null) : null;
        if (turn !== latest) return;
        const canvas = paintStage(image, asFeatured, getComputedStyle(layers).getPropertyValue("--raffi-canvas"));
        // Each picture covers the whole stage, so the ones under it can go once it has faded in.
        canvas.addEventListener("animationend", () => {
            while (canvas.previousSibling) canvas.previousSibling.remove();
        });
        layers.append(canvas);
    }

    $effect(() => {
        void show(src, featured);
        return () => (latest += 1);
    });
</script>

<div bind:this={layers} class="layers absolute inset-0" aria-hidden="true"></div>

<style>
    .layers > :global(canvas) {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        animation: appear 350ms ease both;
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .layers > :global(canvas) {
            animation-duration: 1ms;
        }
    }
</style>
