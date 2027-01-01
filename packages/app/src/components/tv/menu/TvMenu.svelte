<script lang="ts">
    import { onDestroy, tick, type Component } from "svelte";
    import { Film, House, Library, RadioTower, Search, Settings, Tv } from "@lucide/svelte";
    import RaffiMark from "../../common/RaffiMark.svelte";
    import { onBack } from "../../../lib/android/back";
    import { activeLayer } from "../../../lib/android/layers";
    import { authInitializing, currentUser } from "../../../lib/stores/authStore";
    import { router, type Route } from "../../../lib/stores/router";
    import { openSettings } from "../../../lib/stores/settings";
    import { menuOpen, openTab } from "../../../lib/tv/menu/menu";
    import { claimKeys } from "../../../lib/tv/navigation/keyClaims";
    import { focusWhenReady, moveFocusTo } from "../../../lib/tv/navigation/spatialNavigation";
    import { updateStatus } from "../../../lib/updates/status";

    type Tab = { page: Route; label: string; icon: Component<{ size?: number }> };

    const TABS: Tab[] = [
        { page: "search", label: "Search", icon: Search },
        { page: "home", label: "Home", icon: House },
        { page: "movies", label: "Movies", icon: Film },
        { page: "shows", label: "Shows", icon: Tv },
        { page: "lists", label: "Lists", icon: Library },
        { page: "live", label: "Live", icon: RadioTower },
    ];

    let menu: HTMLElement;
    let returnTo: HTMLElement | null = null;

    const items = () => [...menu.querySelectorAll<HTMLElement>("button")];

    $effect(() => {
        if (!$menuOpen) return;
        const focused = document.activeElement;
        returnTo = focused instanceof HTMLElement && focused !== document.body ? focused : null;
        menu.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true });
    });

    /** Hands the remote back to the page, where it was unless the page has changed. */
    async function close() {
        menuOpen.set(false);
        await tick();
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        if (returnTo?.isConnected) moveFocusTo(returnTo, "nearest");
        else focusWhenReady(activeLayer());
    }

    function go(page: Route) {
        returnTo = null;
        openTab(page);
        void close();
    }

    async function showSettings() {
        if ($authInitializing) return;
        await close();
        openSettings();
    }

    function claim(event: KeyboardEvent) {
        if (!$menuOpen) return false;
        const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
        if (step) {
            const all = items();
            all[all.indexOf(document.activeElement as HTMLElement) + step]?.focus({ preventScroll: true });
            return true;
        }
        if (event.key === "ArrowRight") void close();
        return event.key === "ArrowRight" || event.key === "ArrowLeft";
    }

    onDestroy(claimKeys(claim));
    onDestroy(
        onBack(() => {
            if (!$menuOpen) return false;
            void close();
            return true;
        }),
    );
    onDestroy(() => menuOpen.set(false));
</script>

{#snippet entry(label: string, Icon: Component<{ size?: number }>, current: boolean, onclick: () => void, notice = false)}
    <button data-own-focus class="item" aria-current={current ? "page" : undefined} {onclick}>
        <span class="relative shrink-0">
            {#if label === "Settings" && $currentUser?.avatar}
                <img src={$currentUser.avatar} alt="" class="-m-0.5 size-[26px] max-w-none rounded-full object-cover" />
            {:else}
                <Icon size={22} />
            {/if}
            {#if notice}
                <span class="absolute -top-1 -right-1 size-2 rounded-full bg-accent"></span>
            {/if}
        </span>
        <span class="label">{label}</span>
    </button>
{/snippet}

<nav
    bind:this={menu}
    class={[
        "menu fixed inset-y-0 left-0 z-50 flex w-[360px] flex-col py-9 pl-7 text-ink",
        { open: $menuOpen },
    ]}
    inert={!$menuOpen}
    aria-label="Raffi"
>
    <RaffiMark class="relative ml-2 h-7 w-auto self-start text-accent" />
    <div class="relative my-auto flex flex-col gap-2">
        {#each TABS as tab (tab.page)}
            {@render entry(tab.label, tab.icon, tab.page === $router.page, () => go(tab.page))}
        {/each}
    </div>
    <div class="relative">
        {@render entry("Settings", Settings, false, showSettings, $updateStatus.downloaded && !$updateStatus.installsItself)}
    </div>
</nav>

<style>
    .menu {
        pointer-events: none;
    }

    .menu::before {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(to right, var(--raffi-canvas) 45%, transparent);
        opacity: 0;
        transition: opacity 220ms;
    }

    .menu.open::before {
        opacity: 0.94;
    }

    .item {
        display: flex;
        width: 190px;
        height: 48px;
        align-items: center;
        gap: 16px;
        border-radius: 9999px;
        padding-left: 13px;
        font-size: 18px;
        font-weight: 500;
        white-space: nowrap;
        color: color-mix(in oklab, var(--raffi-ink) 50%, transparent);
        /* Clipping the full-width item to its icon keeps opening the menu off the layout. */
        clip-path: inset(0 142px 0 0 round 24px);
        transition:
            clip-path 240ms cubic-bezier(0.22, 1, 0.36, 1),
            color 160ms;
    }

    .open .item {
        clip-path: inset(0 round 24px);
        color: color-mix(in oklab, var(--raffi-ink) 72%, transparent);
    }

    .label {
        opacity: 0;
        transition: opacity 160ms;
    }

    .open .label {
        opacity: 1;
    }

    .item[aria-current="page"] {
        color: var(--raffi-ink);
        background: color-mix(in oklab, var(--raffi-ink) 12%, transparent);
    }

    .item:focus {
        color: var(--raffi-on-accent);
        background: var(--raffi-accent);
    }
</style>
