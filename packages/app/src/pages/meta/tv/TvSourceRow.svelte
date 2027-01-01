<script lang="ts">
    import type { EnrichedStream } from "../../../lib/streams/ranking/types";

    let { item, best, onclick }: { item: EnrichedStream; best: boolean; onclick: () => void } = $props();

    const meta = $derived(item.meta);
    const details = $derived(
        meta.featureBadges
            .map((badge) => badge.label)
            .filter((label) => label !== meta.resolutionLabel && label !== meta.sizeLabel)
            .join(" · "),
    );
    const state = $derived(
        [
            item.isFailed && "Didn't play",
            ...meta.statusBadges.map((badge) => badge.label),
            meta.isP2P && meta.peerCount !== null && `${meta.peerCount} peers`,
        ]
            .filter(Boolean)
            .join(" · "),
    );
</script>

<button
    data-own-focus
    data-tv-autofocus={best || undefined}
    class="row grid w-full grid-cols-[92px_minmax(0,1fr)_auto] items-center gap-x-4 rounded-[22px] px-6.5 text-left focus:bg-accent focus:text-on-accent disabled:opacity-40"
    disabled={item.isFailed}
    {onclick}
>
    <span class="text-[23px] font-bold tabular-nums">{meta.resolutionLabel ?? ""}</span>
    <span class="min-w-0">
        <span class="block truncate text-[19px] font-semibold">{meta.providerLabel}</span>
        <span class="mt-0.5 block truncate text-base opacity-62">{details || meta.infoLine}</span>
    </span>
    <span class="text-right">
        <span class="block text-[17px] font-medium tabular-nums">{meta.sizeLabel ?? ""}</span>
        <span class="mt-0.5 block text-[15px] opacity-62">{state}</span>
    </span>
</button>

<style>
    /* Long lists of sources only cost what's on screen. */
    .row {
        height: 88px;
        content-visibility: auto;
        contain-intrinsic-height: 88px;
    }
</style>
