<script lang="ts">
    import { onMount, untrack, type Snippet } from "svelte";
    import { Search, Mic, Plus } from "@lucide/svelte";
    import type { SearchTitleResult } from "../../lib/library/titleSearch";
    import { TitleSearch } from "../../lib/library/titleSearchSession.svelte";
    import { findCorrectedTitleType } from "../../lib/library/titleType";
    import { router } from "../../lib/stores/router";
    import { isTvPlatform } from "../../lib/shell/platform";
    import { listenForSpeech } from "../../lib/android/voice";
    import { channelQuery } from "../../lib/live/library";
    import { fade } from "svelte/transition";
    import { portalToBody } from "../common/portal";
    import ContextMenu from "../common/menu/ContextMenu.svelte";
    import ListsPopup from "../meta/modals/ListsPopup.svelte";
    import HeaderActions from "./header/HeaderActions.svelte";
    import RaffiMark from "../common/RaffiMark.svelte";
    import SearchResults from "./header/SearchResults.svelte";
    import LinkResult from "./header/LinkResult.svelte";
    import { parsePlayableLink } from "../../lib/streams/playableLink";
    import {
        HOME_SEARCH_BAR_POSITION_AUTO,
        HOME_SEARCH_BAR_POSITION_BOTTOM,
        HOME_SEARCH_BAR_POSITION_CHANGED_EVENT,
        type HomeSearchBarPosition,
        getStoredHomeSearchBarPosition,
    } from "../../lib/home/searchBarSettings";

    let {
        absolute = true,
        onLogoClick,
        leading,
    }: { absolute?: boolean; onLogoClick?: () => void; leading?: Snippet } = $props();

    const search = new TitleSearch();
    let searchArea: HTMLDivElement | null = null;
    let showSearchResults = $state(false);
    let commandHint = $state("");
    let linkResult = $state.raw<LinkResult>();
    let searchBarPositionPreference = $state<HomeSearchBarPosition>(HOME_SEARCH_BAR_POSITION_AUTO);
    let autoDockToBottom = $state(false);
    let portraitLayout = $state(false);

    // Context Menu State
    let showContextMenu = $state(false);
    let contextMenuX = $state(0);
    let contextMenuY = $state(0);
    let selectedImdbId = $state("");
    let selectedType = $state("movie"); // Default to movie for search results
    let selectedTitle = ""; // Store title for verification
    let showListsPopup = $state(false);
    let scrollContainer: HTMLElement | null = null;
    const HEADER_SCROLL_ENTER_THRESHOLD = 140;
    const HEADER_SCROLL_LEAVE_THRESHOLD = 96;

    function updateAutoDockPosition() {
        if (searchBarPositionPreference !== HOME_SEARCH_BAR_POSITION_AUTO) {
            autoDockToBottom = false;
            return;
        }

        if ($router.page !== "home") {
            autoDockToBottom = false;
            return;
        }

        const container =
            scrollContainer ??
            (document.querySelector(
                "[data-scroll-container]",
            ) as HTMLElement | null);

        const scrollTop = container ? container.scrollTop : window.scrollY;
        const enterThreshold = HEADER_SCROLL_ENTER_THRESHOLD;
        const leaveThreshold = HEADER_SCROLL_LEAVE_THRESHOLD;

        if (autoDockToBottom) {
            autoDockToBottom = scrollTop > leaveThreshold;
        } else {
            autoDockToBottom = scrollTop > enterThreshold;
        }
    }

    function refreshSearchBarPositionPreference() {
        searchBarPositionPreference = getStoredHomeSearchBarPosition();
        updateAutoDockPosition();
    }

    const runCommand = (rawCommand: string) => {
        const normalized = rawCommand.trim().toLowerCase();
        if (!normalized) return false;

        switch (normalized) {
            case "/test_update":
            case "/test-update":
                window.dispatchEvent(new CustomEvent("raffi-test-update"));
                commandHint = "Triggered test update.";
                return true;
            default:
                commandHint = `Unknown command: ${normalized}`;
                return false;
        }
    };

    const handleCommandEnter = () => {
        const trimmed = search.query.trim();
        if (!trimmed.startsWith("/")) return false;
        const handled = runCommand(trimmed);
        search.search("");
        showSearchResults = false;
        return handled;
    };

    function handleSearch(e: Event) {
        runSearch((e.target as HTMLInputElement).value);
    }

    async function searchByVoice() {
        const spoken = await listenForSpeech();
        if (!spoken) return;
        if (channelMode) channelQuery.set(spoken);
        else runSearch(spoken);
    }

    function runSearch(query: string) {
        commandHint = "";
        search.search(query);
        const trimmed = query.trim();
        showSearchResults = Boolean(trimmed) && !trimmed.startsWith("/");
    }

    const handleSearchKeydown = (event: KeyboardEvent) => {
        if (event.key !== "Enter") return;
        if (link) {
            event.preventDefault();
            linkResult?.activate();
            return;
        }
        if (search.query.trim().startsWith("/")) {
            event.preventDefault();
            handleCommandEnter();
        }
    };

    function closeSearch() {
        // Delay closing to allow clicks on results or context menu
        setTimeout(() => {
            // Only close if we're not interacting with context menu or popup
            if (!showContextMenu && !showListsPopup && !searchArea?.contains(document.activeElement)) {
                showSearchResults = false;
            }
        }, 200);
    }

    function navigateToMeta(
        imdbId: string,
        type: string,
        name: string,
    ) {
        router.navigate("meta", { imdbId, type, name });
    }

    function handleContextMenu(
        e: MouseEvent,
        result: SearchTitleResult,
    ) {
        contextMenuX = e.clientX;
        contextMenuY = e.clientY;
        selectedImdbId = result.imdbId;
        selectedType = result.type;
        selectedTitle = result.name;
        showContextMenu = true;
    }

    const inputClass =
        "bg-transparent text-ink/85 text-center px-[clamp(20px,2vw,40px)] w-full min-w-0 text-[clamp(18px,1.5vw,28px)] font-normal outline-none focus:outline-none focus:ring-0 transition-[font-size,padding] duration-300";

    const channelMode = $derived($router.page === "live");
    const link = $derived(channelMode ? null : parsePlayableLink(search.query));
    const totalSearchResults = $derived(search.results.movies.length + search.results.series.length);
    /** On TV the bar is only part of Live, and stays in its header. */
    const searchDockBottom = $derived(
        !isTvPlatform &&
            (portraitLayout ||
                searchBarPositionPreference === HOME_SEARCH_BAR_POSITION_BOTTOM ||
                (searchBarPositionPreference === HOME_SEARCH_BAR_POSITION_AUTO &&
                    $router.page === "home" &&
                    autoDockToBottom)),
    );
    const homeOverlayMode = $derived(absolute && $router.page === "home");
    const portalSearchDock = $derived(homeOverlayMode || portraitLayout);

    $effect(() => {
        if (searchBarPositionPreference !== HOME_SEARCH_BAR_POSITION_AUTO) return;
        $router.page;
        untrack(updateAutoDockPosition);
    });

    onMount(() => {
        const portrait = window.matchMedia("(orientation: portrait)");
        const updatePortrait = () => {
            portraitLayout = portrait.matches;
        };
        updatePortrait();
        portrait.addEventListener("change", updatePortrait);
        refreshSearchBarPositionPreference();
        scrollContainer = document.querySelector(
            "[data-scroll-container]",
        ) as HTMLElement | null;
        updateAutoDockPosition();
        const scrollTarget = scrollContainer ?? window;
        scrollTarget.addEventListener("scroll", updateAutoDockPosition, { passive: true });
        window.addEventListener(
            HOME_SEARCH_BAR_POSITION_CHANGED_EVENT,
            refreshSearchBarPositionPreference,
        );

        return () => {
            portrait.removeEventListener("change", updatePortrait);
            scrollTarget.removeEventListener("scroll", updateAutoDockPosition);
            window.removeEventListener(
                HOME_SEARCH_BAR_POSITION_CHANGED_EVENT,
                refreshSearchBarPositionPreference,
            );
        };
    });

    async function handleAddToList() {
        const correctedType = await findCorrectedTitleType(
            selectedImdbId,
            selectedType,
            selectedTitle,
        );
        if (correctedType) selectedType = correctedType;

        showListsPopup = true;
    }
</script>

<div
    class="{absolute
        ? 'absolute'
        : 'relative'} {homeOverlayMode ? 'scheme-dark' : ''} top-0 left-0 w-full p-[clamp(24px,2.7vw,50px)] flex flex-row justify-between items-center z-50"
>
    {#if isTvPlatform}
        <div class="h-[clamp(56px,4vw,80px)]"></div>
    {:else}
        <button
            class="hover:opacity-80 transition-opacity"
            onclick={() => {
                router.navigate("home");
                onLogoClick?.();
            }}
        >
            <RaffiMark class="header-logo h-[clamp(56px,4vw,80px)] w-auto text-ink/85" />
        </button>
    {/if}

    <div
        use:portalToBody={portalSearchDock}
        style={homeOverlayMode || portraitLayout
            ? `top: ${portraitLayout || searchDockBottom
                ? "calc(100dvh - clamp(20px, 3vh, 32px) - clamp(56px, 4vw, 80px))"
                : "clamp(24px, 2.7vw, 50px)"};`
            : ""}
        class={`flex flex-col left-1/2 -translate-x-1/2 ${homeOverlayMode && !searchDockBottom ? "scheme-dark" : ""} ${
            homeOverlayMode || portraitLayout
                ? "fixed z-[140] will-change-[top] transition-[top,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                : "absolute"
        }`}
    >
        <div bind:this={searchArea}>
            {#if portraitLayout || searchDockBottom}
                <div
                    class="pointer-events-none absolute -inset-x-6 -inset-y-4 -z-10 rounded-[48px] bg-ink/[0.09] blur-2xl opacity-35"
                ></div>
            {/if}
            <div
                data-focus-ring
                class={`search-shell flex h-[clamp(56px,4vw,80px)] flex-row gap-0 rounded-full overflow-clip bg-raised/70 backdrop-blur-md z-20 transition-[width,height,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    portraitLayout
                        ? "w-[calc(100vw-clamp(32px,8vw,72px))] max-w-[720px]"
                        : "w-[clamp(340px,36vw,680px)] max-w-[48vw]"
                } ${
                    portraitLayout || searchDockBottom
                        ? "shadow-[0_18px_54px_rgba(0,0,0,0.6)] ring-1 ring-ink/12"
                        : ""
                }`}
            >
                {#if leading}
                    {@render leading()}
                {:else}
                    <div class="search-icon flex w-[clamp(56px,4vw,80px)] shrink-0 items-center justify-center pl-2 text-ink/70">
                        <Search size={40} strokeWidth={2} />
                    </div>
                {/if}

                {#if channelMode}
                    <input
                        type="text"
                        placeholder="search channels"
                        spellcheck="false"
                        class={inputClass}
                        oninput={(event) => channelQuery.set(event.currentTarget.value)}
                        onkeydown={(event) => event.key === "Escape" && channelQuery.set("")}
                        value={$channelQuery}
                    />
                {:else}
                    <input
                        type="text"
                        placeholder="search for anything"
                        class={inputClass}
                        oninput={handleSearch}
                        onkeydown={handleSearchKeydown}
                        onfocus={() => {
                            if (search.query) showSearchResults = true;
                        }}
                        onblur={closeSearch}
                        value={search.query}
                    />
                {/if}

                {#if isTvPlatform}
                    <button
                        data-own-focus
                        class="search-icon flex w-[clamp(56px,4vw,80px)] shrink-0 items-center justify-center text-ink/75 transition-colors focus:bg-ink focus:text-canvas"
                        aria-label="Search by voice"
                        onclick={searchByVoice}
                    >
                        <Mic size={36} strokeWidth={2} />
                    </button>
                {/if}
            </div>

            {#if commandHint}
                <div
                    class={`absolute left-0 w-full bg-surface/90 backdrop-blur-xl rounded-[24px] p-4 text-ink/70 text-sm z-100 ${
                        portraitLayout || searchDockBottom ? "bottom-[90px]" : "top-[90px]"
                    }`}
                    transition:fade={{ duration: 200 }}
                >
                    {commandHint}
                </div>
            {:else if link && showSearchResults}
                <div
                    class="absolute left-1/2 z-100 w-[min(780px,76vw)] -translate-x-1/2 {portraitLayout || searchDockBottom ? 'bottom-[90px]' : 'top-[90px]'}"
                    transition:fade={{ duration: 200 }}
                >
                    <LinkResult bind:this={linkResult} {link} />
                </div>
            {:else if showSearchResults && (totalSearchResults > 0 || search.loading)}
                <SearchResults
                    query={search.query}
                    results={search.results}
                    loading={search.loading}
                    above={portraitLayout || searchDockBottom}
                    onOpen={(result) => navigateToMeta(result.imdbId, result.type, result.name)}
                    onContextMenu={handleContextMenu}
                />
            {/if}
        </div>
    </div>

    {#if showContextMenu}
        <ContextMenu
            x={contextMenuX}
            y={contextMenuY}
            items={[{ label: "Add to List", icon: Plus, run: () => void handleAddToList() }]}
            onClose={() => (showContextMenu = false)}
        />
    {/if}

    <ListsPopup
        bind:visible={showListsPopup}
        imdbId={selectedImdbId}
        type={selectedType}
    />

    {#if !isTvPlatform}
        <HeaderActions />
    {/if}
</div>

<style>
    .header-logo {
        transition: height 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .search-icon :global(svg) {
        width: clamp(24px, 1.7vw, 32px);
        height: clamp(24px, 1.7vw, 32px);
        transition: width 300ms cubic-bezier(0.22, 1, 0.36, 1), height 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }
</style>
