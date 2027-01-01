<script lang="ts">
    let { index, count }: { index: number; count: number } = $props();

    const TRACK = 640;
    const SHORTEST = 64;

    const length = $derived(Math.max(SHORTEST, TRACK / count));
    const offset = $derived((index / (count - 1)) * (TRACK - length));
</script>

<div
    class="thumb absolute top-10 right-3 w-1 rounded-full bg-ink/45"
    style="height: {length}px; transform: translateY({offset}px)"
    aria-hidden="true"
></div>

<style>
    .thumb {
        transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    @media (prefers-reduced-motion: reduce) {
        .thumb {
            transition: none;
        }
    }
</style>
