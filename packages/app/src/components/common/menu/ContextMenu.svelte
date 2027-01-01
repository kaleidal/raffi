<script lang="ts" module>
    import type { Component } from "svelte";

    export type MenuItem = {
        label: string;
        icon: Component<{ size?: number; strokeWidth?: number }>;
        /** Set apart from the rest, for what can't be undone. */
        danger?: boolean;
        run: () => void;
    };
</script>

<script lang="ts">
    import { fade } from "svelte/transition";
    import { portal } from "../portal";

    let { x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void } = $props();

    const EDGE = 12;

    let menu = $state<HTMLDivElement>();

    const left = $derived(menu ? Math.max(EDGE, Math.min(x, innerWidth - menu.offsetWidth - EDGE)) : x);
    const top = $derived(menu ? Math.max(EDGE, Math.min(y, innerHeight - menu.offsetHeight - EDGE)) : y);

    function choose(item: MenuItem) {
        onClose();
        item.run();
    }
</script>

<svelte:document
    onclick={(event) => !menu?.contains(event.target as Node) && onClose()}
    onkeydown={(event) => event.key === "Escape" && onClose()}
/>

<div
    use:portal
    bind:this={menu}
    class="fixed z-300 flex min-w-[170px] flex-col rounded-xl bg-surface py-2"
    style="top: {top}px; left: {left}px;"
    transition:fade={{ duration: 100 }}
    oncontextmenu={(event) => event.preventDefault()}
    role="menu"
    tabindex="-1"
>
    {#each items as item (item.label)}
        {#if item.danger}
            <div class="my-1 h-px bg-ink/10"></div>
        {/if}
        <button
            role="menuitem"
            class="flex items-center gap-2 px-4 py-2 text-left text-sm transition-colors {item.danger
                ? 'text-danger hover:bg-danger/10'
                : 'text-ink/80 hover:bg-ink/10 hover:text-ink'}"
            onclick={() => choose(item)}
        >
            <item.icon size={16} strokeWidth={2} />
            {item.label}
        </button>
    {/each}
</div>
