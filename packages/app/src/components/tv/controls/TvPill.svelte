<script lang="ts">
    import type { Component } from "svelte";
    import BusyIcon from "../../common/loading/BusyIcon.svelte";

    let {
        label,
        icon: Icon,
        solid = false,
        primary = false,
        autofocus = false,
        busy = false,
        onclick,
    }: {
        label: string;
        icon?: Component<{ size?: number; fill?: string }>;
        /** Draws the icon filled in. */
        solid?: boolean;
        primary?: boolean;
        /** Where the remote starts. */
        autofocus?: boolean;
        busy?: boolean;
        onclick: () => void;
    } = $props();
</script>

<button
    data-own-focus
    data-tv-autofocus={autofocus || undefined}
    class="tv-ring relative flex h-13 shrink-0 items-center gap-2.5 rounded-full px-6.5 text-lg font-semibold whitespace-nowrap {primary
        ? 'bg-accent text-on-accent'
        : 'bg-ink/13'}"
    aria-busy={busy || undefined}
    onclick={() => busy || onclick()}
>
    {#if Icon}
        <span class="size-[22px]">
            <BusyIcon {busy} size="22px">
                <Icon size={22} fill={solid ? "currentColor" : "none"} />
            </BusyIcon>
        </span>
    {/if}
    {label}
</button>
