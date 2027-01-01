<script lang="ts">
    import Home from "./pages/Home.svelte";
    import { router } from "./lib/stores/router";
    import { onDestroy, onMount, tick } from "svelte";
    import { enableRPC, disableRPC } from "./lib/shell/rpc";
    import ShapeLoader from "./components/common/loading/ShapeLoader.svelte";
    import SettingsModal from "./components/settings/SettingsModal.svelte";
    import TvSettings from "./components/settings/TvSettings.svelte";
    import TvPairingCode from "./components/tv/TvPairingCode.svelte";
    import TvRemote from "./components/tv/TvRemote.svelte";
    import TvMenu from "./components/tv/menu/TvMenu.svelte";
    import PlayerLoadingScreen from "./pages/player/components/loading/PlayerLoadingScreen.svelte";
    import { loadingScreen } from "./pages/player/components/loading/loadingScreen.svelte";
    import ConfirmDialog from "./components/common/dialog/ConfirmDialog.svelte";
    import UpdatePrompt from "./components/updates/UpdatePrompt.svelte";
    import { initAuth } from "./lib/stores/authStore";
    import { warmTraktClientAuth } from "./lib/db/db";
    import { isAndroidPlatform, isDesktopPlatform, isTvPlatform } from "./lib/shell/platform";
    import { acceptDroppedVideos, playLocalVideo } from "./lib/shell/localFile";
    import { hasMenu, menuOpen } from "./lib/tv/menu/menu";
    import { focusPage } from "./lib/tv/remote";
    import { isStagePage } from "./lib/tv/stage/cursor.svelte";
    import { nativeVideoVisible } from "./lib/android/nativeVideo";
    import { applyTheme } from "./lib/appearance/theme";
    import { loadCustomThemes } from "./lib/appearance/customThemes";

    onDestroy(applyTheme());
    onDestroy(loadCustomThemes());

    type PageComponent = typeof Home | any;

    const pageLoaders: Record<string, () => Promise<{ default: PageComponent }>> = {
        home: () => import("./pages/tv/TvHome.svelte") as Promise<{ default: PageComponent }>,
        movies: () => import("./pages/tv/TvCatalog.svelte") as Promise<{ default: PageComponent }>,
        shows: () => import("./pages/tv/TvCatalog.svelte") as Promise<{ default: PageComponent }>,
        search: () => import("./pages/tv/TvSearch.svelte") as Promise<{ default: PageComponent }>,
        meta: () => import("./pages/meta/Meta.svelte") as Promise<{ default: PageComponent }>,
        player: () =>
            (isAndroidPlatform
                ? import("./pages/player/android/AndroidPlayer.svelte")
                : import("./pages/player/Player.svelte")) as Promise<{ default: PageComponent }>,
        lists: () =>
            (isTvPlatform ? import("./pages/tv/TvLists.svelte") : import("./pages/lists/Lists.svelte")) as Promise<{ default: PageComponent }>,
        live: () =>
            (isTvPlatform ? import("./pages/tv/TvLive.svelte") : import("./pages/live/LiveTV.svelte")) as Promise<{ default: PageComponent }>,
        "live-player": () => import("./pages/live/player/LivePlayer.svelte") as Promise<{ default: PageComponent }>,
    };

    /** TVs have a Home of their own, which the other platforms never load. */
    const pageCache: Record<string, PageComponent> = isTvPlatform ? {} : { home: Home };
    const pendingPages: Record<string, Promise<PageComponent> | undefined> = {};

    const PREFETCH_AFTER: Record<string, string> = {
        home: "meta",
        meta: "player",
        live: "live-player",
    };

    let ActivePage = $state.raw<PageComponent>(isTvPlatform ? null : Home);
    let routeLoading = $state(false);
    let pageLoadToken = 0;

    const loadPage = (page: string) => {
        const cached = pageCache[page];
        if (cached) return Promise.resolve(cached);

        const loader = pageLoaders[page];
        if (!loader) return Promise.resolve(Home);

        const pending = pendingPages[page];
        if (pending) return pending;

        const promise = loader()
            .then((mod) => {
                pageCache[page] = mod.default;
                return mod.default;
            })
            .finally(() => {
                delete pendingPages[page];
            });
        pendingPages[page] = promise;
        return promise;
    };

    const prefetchPage = (page: string) => {
        if (pageCache[page] || !pageLoaders[page]) return;
        void loadPage(page).catch(() => {});
    };

    const ensurePageLoaded = async (page: string) => {
        const token = ++pageLoadToken;
        const cached = pageCache[page];
        if (cached) {
            ActivePage = cached;
            routeLoading = false;
            return;
        }

        routeLoading = true;

        try {
            const component = await loadPage(page);
            if (token !== pageLoadToken) return;
            ActivePage = component;
        } catch (err) {
            console.error(`Failed to load page module: ${page}`, err);
            if (token !== pageLoadToken) return;
            ActivePage = Home;
        } finally {
            if (token === pageLoadToken) routeLoading = false;
        }
    };

    $effect.pre(() => {
        void ensurePageLoaded($router.page);
    });

    $effect(() => {
        $router.page;
        ActivePage;
        if (isTvPlatform && !routeLoading) focusPage();
    });

    $effect(() => {
        const next = PREFETCH_AFTER[$router.page];
        if (next) prefetchPage(next);
    });

    let showTitleBar = $state(false);
    let scrollContainerElem: HTMLDivElement | null = null;

    const routeKey = $derived(`${$router.page}:${JSON.stringify($router.params)}`);

    function handlePointerButtons(event: PointerEvent) {
        if (event.pointerType !== "mouse") return;
        if (event.button === 3) {
            const navigated = router.back();
            if (navigated) {
                event.preventDefault();
            }
        }
    }

    const resetRouteScroll = async () => {
        await tick();

        const container = scrollContainerElem;
        if (container) {
            container.scrollTop = 0;
            container.scrollLeft = 0;
        }

        if (typeof window !== "undefined") {
            window.scrollTo(0, 0);
            window.requestAnimationFrame(() => {
                if (!scrollContainerElem) return;
                scrollContainerElem.scrollTop = 0;
                scrollContainerElem.scrollLeft = 0;
            });
        }
    };

    onMount(() => {
        showTitleBar = Boolean((window as any)?.electronAPI?.usesTitleBarOverlay);

        try {
            const storedRpc = localStorage.getItem("discord_rpc_enabled");
            const rpcEnabled = storedRpc !== null ? storedRpc === "true" : true;
            if (rpcEnabled) {
                enableRPC();
            } else {
                disableRPC();
            }
        } catch {
            // ignore
        }

        const init = async () => {
            try {
                await initAuth();
                void warmTraktClientAuth();
            } catch (err) {
                console.error("Auth initialization failed", err);
            }
        };

        init();
        window.addEventListener("pointerup", handlePointerButtons);

        (window as any).electronAPI?.onOpenFile?.(playLocalVideo);
        const stopAcceptingDrops = isDesktopPlatform ? acceptDroppedVideos() : null;

        return () => {
            window.removeEventListener("pointerup", handlePointerButtons);
            stopAcceptingDrops?.();
        };
    });

    $effect(() => {
        document.body.classList.toggle("native-video", $nativeVideoVisible);
    });

    $effect(() => {
        routeKey;
        void resetRouteScroll();
    });
</script>

<div
    class={[
        "w-screen h-screen overflow-hidden flex flex-col",
        { "bg-canvas": !$nativeVideoVisible, "scheme-dark": isTvPlatform && isStagePage($router.page) },
    ]}
>
    {#if showTitleBar}
        <div
            class="fixed top-0 left-0 right-0 h-[32px] z-[1000]"
            style="-webkit-app-region: drag"
        ></div> 
    {/if}

    <div
        bind:this={scrollContainerElem}
        class={["relative flex-1 min-h-0 overflow-x-hidden overflow-y-auto", { "behind-menu": $menuOpen }]}
        data-scroll-container
    >
        <div class="w-full min-h-full">
            <ActivePage {...$router.params as any} />

            {#if routeLoading && !loadingScreen.current.loading}
                <div
                    class="fixed inset-0 z-[400] flex items-center justify-center bg-canvas"
                    aria-live="polite"
                    aria-label="Loading page"
                >
                    <ShapeLoader size="60px" />
                </div>
            {/if}
        </div>
    </div>


    {#if isTvPlatform}
        <TvSettings />
        {#if hasMenu($router.page)}
            <TvMenu />
        {/if}
        <TvPairingCode />
    {:else}
        <SettingsModal />
        <TvRemote />
    {/if}

    <PlayerLoadingScreen {...loadingScreen.current} />

    <UpdatePrompt />
    <ConfirmDialog />

</div>
