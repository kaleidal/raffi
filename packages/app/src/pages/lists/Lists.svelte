<script lang="ts">
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import SearchBar from "../../components/home/SearchBar.svelte";
    import PageLoading from "../../components/common/loading/PageLoading.svelte";
    import AmbientBackdrop from "../../components/common/ambient/AmbientBackdrop.svelte";
    import { collapseOnScroll } from "../../components/common/collapseOnScroll";
    import ListsEmpty from "./components/ListsEmpty.svelte";
    import ListTabs from "./components/ListTabs.svelte";
    import ListFeature from "./components/ListFeature.svelte";
    import ListItemGrid from "./components/ListItemGrid.svelte";
    import { isTvPlatform } from "../../lib/shell/platform";
    import { loadLists } from "./dataLoader";
    import { loaded, lists, selectedItem, selectedListId } from "./listsState";

    const HOME_REFRESH_EVENT = "raffi:home-refresh";

    let refreshRequestId = 0;
    let header = $state.raw<HTMLDivElement>();
    let headerCollapsed = $state(false);

    async function refreshLists(showLoading = false) {
        const requestId = ++refreshRequestId;
        if (showLoading) loaded.set(false);
        await loadLists();
        if (requestId === refreshRequestId) loaded.set(true);
    }

    onMount(() => {
        void refreshLists(true);
        const handleRefresh = () => void refreshLists();
        window.addEventListener(HOME_REFRESH_EVENT, handleRefresh);
        return () => window.removeEventListener(HOME_REFRESH_EVENT, handleRefresh);
    });
</script>

<div
    class="relative flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-canvas"
    use:collapseOnScroll={{ header, onChange: (collapsed) => (headerCollapsed = collapsed) }}
>
    <AmbientBackdrop src={$selectedItem?.background || $selectedItem?.poster} />

    {#if !isTvPlatform}
        <div bind:this={header} class="page-header relative z-20" class:collapsed={headerCollapsed}>
            <div>
                <SearchBar absolute={false} />
            </div>
        </div>
    {/if}

    {#if $loaded}
        {#if $lists.length === 0}
            <ListsEmpty />
        {:else}
            <div
                class="page-body relative z-10 mx-auto flex min-h-0 w-full max-w-[1680px] flex-1 flex-col gap-[clamp(16px,1.6vw,26px)] px-[var(--raffi-page-gutter)] {isTvPlatform ? 'pt-9' : ''}"
                in:fade={{ duration: 300 }}
            >
                <ListTabs />
                <ListFeature />
                <div class="no-scrollbar -mx-3 min-h-0 flex-1 overflow-y-auto px-3 pt-2">
                    {#if $selectedListId}
                        <ListItemGrid listId={$selectedListId} />
                    {/if}
                </div>
            </div>
        {/if}
    {:else}
        <PageLoading />
    {/if}
</div>
