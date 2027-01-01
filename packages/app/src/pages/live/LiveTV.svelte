<script lang="ts">
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import { RotateCw } from "@lucide/svelte";
    import SearchBar from "../../components/home/SearchBar.svelte";
    import LoadingSpinner from "../../components/common/loading/LoadingSpinner.svelte";
    import ShapeLoader from "../../components/common/loading/ShapeLoader.svelte";
    import AmbientBackdrop from "../../components/common/ambient/AmbientBackdrop.svelte";
    import { collapseOnScroll } from "../../components/common/collapseOnScroll";
    import SourcePicker from "./components/SourcePicker.svelte";
    import GroupPicker from "./components/GroupPicker.svelte";
    import ChannelMenu from "./components/ChannelMenu.svelte";
    import ChannelGrid from "./components/ChannelGrid.svelte";
    import ChannelGuide from "./guide/ChannelGuide.svelte";
    import SourcesModal from "./sources/SourcesModal.svelte";
    import LiveEmpty from "./components/LiveEmpty.svelte";
    import { logoUrl } from "../../lib/live/network/proxy";
    import { ALL_CHANNELS, FAVOURITES } from "../../lib/live/preferences";
    import type { LiveChannel } from "../../lib/live/types";
    import { LiveBrowser } from "./liveBrowser.svelte";

    const live = new LiveBrowser();

    let showSources = $state(false);
    let menu = $state.raw<{ x: number; y: number; channel: LiveChannel } | null>(null);
    let header = $state.raw<HTMLDivElement>();
    let headerCollapsed = $state(false);

    const counts = $derived.by(() => {
        const channels = live.lineup?.channels ?? [];
        const result = new Map<string, number>([[ALL_CHANNELS, channels.length]]);
        for (const channel of channels) {
            result.set(channel.group, (result.get(channel.group) ?? 0) + 1);
            if (live.favourites.has(channel.id)) result.set(FAVOURITES, (result.get(FAVOURITES) ?? 0) + 1);
        }
        return result;
    });
    const Channels = $derived(live.layout === "guide" ? ChannelGuide : ChannelGrid);

    function showMenu(event: MouseEvent, channel: LiveChannel) {
        menu = { x: event.clientX, y: event.clientY, channel };
    }

    onMount(() => live.start());
</script>

<SourcesModal bind:open={showSources} onSaved={(saved) => live.select(saved, true)} onRemoved={(id) => live.removed(id)} />

{#if menu}
    <ChannelMenu
        x={menu.x}
        y={menu.y}
        favourite={live.favourites.has(menu.channel.id)}
        onToggleFavourite={() => menu && live.toggleFavourite(menu.channel)}
        onClose={() => (menu = null)}
    />
{/if}

<div
    class="relative flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-canvas"
    use:collapseOnScroll={{ header, onChange: (collapsed) => (headerCollapsed = collapsed) }}
>
    <AmbientBackdrop src={logoUrl(live.highlighted?.logo)} />

    <div bind:this={header} class="page-header relative z-20" class:collapsed={headerCollapsed}>
        <div>
            <SearchBar absolute={false}>
                {#snippet leading()}
                    <SourcePicker
                        sources={live.sources}
                        activeId={live.source?.id}
                        onSelect={(next) => live.select(next)}
                        onManage={() => (showSources = true)}
                    />
                {/snippet}
            </SearchBar>
        </div>
    </div>

    <div class="page-body relative z-10 flex min-h-0 flex-1 flex-col gap-[clamp(14px,1.4vw,24px)] px-[var(--raffi-page-gutter)] pt-[clamp(8px,1vw,16px)]">
        {#if !live.settingsLoaded}
            <div class="flex flex-1 items-center justify-center"><ShapeLoader size="60px" /></div>
        {:else if !live.sources.length}
            <LiveEmpty title="Watch live TV" actionLabel="Add a source" onAction={() => (showSources = true)}>
                Add an M3U playlist or an Xtream Codes account.
            </LiveEmpty>
        {:else if !live.lineup}
            {#if live.error}
                <LiveEmpty title="Couldn't load channels" actionLabel="Try again" onAction={() => live.refresh()}>
                    {live.error}
                </LiveEmpty>
            {:else}
                <div class="flex flex-1 items-center justify-center"><ShapeLoader size="60px" /></div>
            {/if}
        {:else}
            <div class="flex items-center justify-between gap-4" in:fade={{ duration: 200 }}>
                <GroupPicker groups={live.groups} value={live.group} {counts} onChange={(group) => live.chooseGroup(group)} />
                <div class="flex min-w-0 items-center gap-3 text-sm text-ink/45">
                    {#if live.busy}
                        <LoadingSpinner size="16px" />
                    {/if}
                    <span class="truncate" title={live.statusDetails}>{live.status}</span>
                    <button
                        class="rounded-full p-2 text-ink/45 hover:bg-ink/10 hover:text-ink disabled:opacity-40"
                        aria-label="Refresh"
                        disabled={live.busy}
                        onclick={() => live.refresh()}
                    >
                        <RotateCw size={18} strokeWidth={2} />
                    </button>
                </div>
            </div>

            <div class="min-h-0 flex-1" in:fade={{ duration: 200 }}>
                {#if live.channels.length === 0}
                    <p class="pt-16 text-center text-ink/45">No channels match.</p>
                {:else}
                    {#key live.view}
                        <Channels
                            channels={live.channels}
                            now={live.now}
                            onPlay={(channel) => live.play(channel)}
                            onMenu={showMenu}
                            onHighlight={(channel) => live.highlight(channel)}
                        />
                    {/key}
                {/if}
            </div>
        {/if}
    </div>
</div>
