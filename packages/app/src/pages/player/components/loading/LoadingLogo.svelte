<script lang="ts">
    let {
        logo,
        name,
        progress,
    }: {
        logo: string | null;
        name: string;
        /** How much of the logo is filled in, or null while there's no telling. */
        progress: number | null;
    } = $props();

    const FILL_OUT_MS = 260;

    let logoFailed = $state(false);

    const rest = $derived(100 - (progress ?? 0) * 100);

    /** Fills the logo in completely as the video takes over. */
    const fillOut = (_: Element, { side }: { side: 1 | -1 }) => ({
        duration: FILL_OUT_MS,
        css: (t: number) => `transform: translateX(calc(var(--rest) * ${side * t}))`,
    });
</script>

{#snippet art()}
    {#if logo && !logoFailed}
        <img src={logo} alt={name} class="logo" onerror={() => (logoFailed = true)} />
    {:else}
        <span class="name block text-center leading-tight font-bold text-balance">{name}</span>
    {/if}
{/snippet}

<div class="relative" style="--rest: {rest}%">
    <div class="ghost" class:waiting={progress === null}>
        {@render art()}
    </div>
    <!-- The logo slides one way as its window slides the other, so it fills in without being repainted. -->
    <div class="window absolute inset-0 overflow-hidden" aria-hidden="true" out:fillOut|global={{ side: -1 }}>
        <div class="filled" out:fillOut|global={{ side: 1 }}>
            {@render art()}
        </div>
    </div>
</div>

<style>
    .logo {
        max-width: min(760px, 72vmin);
        max-height: 36vmin;
    }

    .name {
        max-width: min(1100px, 84vw);
        font-size: clamp(38px, 8vmin, 92px);
    }

    .ghost {
        opacity: 0.2;
    }

    .ghost.waiting {
        animation: breathe 1.5s ease-in-out infinite alternate;
    }

    .window {
        transform: translateX(calc(var(--rest) * -1));
    }

    .filled {
        transform: translateX(var(--rest));
    }

    .window,
    .filled {
        transition: transform 900ms cubic-bezier(0.2, 0, 0, 1);
    }

    @keyframes breathe {
        from {
            opacity: 0.16;
            scale: 0.985;
        }
        to {
            opacity: 0.5;
            scale: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .ghost.waiting {
            animation: none;
            opacity: 0.35;
        }

        .window,
        .filled {
            transition: none;
        }
    }
</style>
