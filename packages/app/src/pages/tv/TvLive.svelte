<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { ChevronDown, Play, Refresh, Search, Star, StarOff, Stream } from "../../lib/icons";
    import PageLoading from "../../components/common/loading/PageLoading.svelte";
    import AmbientBackdrop from "../../components/common/ambient/AmbientBackdrop.svelte";
    import TvOptions, { type TvOption } from "../../components/tv/controls/TvOptions.svelte";
    import TvPill from "../../components/tv/controls/TvPill.svelte";
    import { topModal } from "../../lib/android/layers";
    import { channelQuery, guideProgrammes } from "../../lib/live/library";
    import { nowAndNext } from "../../lib/live/lineup";
    import { logoUrl } from "../../lib/live/network/proxy";
    import type { LiveChannel } from "../../lib/live/types";
    import { watchHold } from "../../lib/tv/navigation/holdOk";
    import { claimKeys } from "../../lib/tv/navigation/keyClaims";
    import ChannelGrid from "../live/components/ChannelGrid.svelte";
    import ChannelLogo from "../live/components/ChannelLogo.svelte";
    import ChannelGuide from "../live/guide/ChannelGuide.svelte";
    import { formatClock } from "../live/guide/timeline";
    import { LiveBrowser } from "../live/liveBrowser.svelte";
    import SourcesModal from "../live/sources/SourcesModal.svelte";

    const live = new LiveBrowser();

    let channelArea = $state.raw<HTMLDivElement>();
    let focused: LiveChannel | null = null;
    let choosing = $state<"group" | "source" | null>(null);
    let options = $state.raw<LiveChannel | null>(null);
    let managingSources = $state(false);

    const Channels = $derived(live.layout === "guide" ? ChannelGuide : ChannelGrid);
    const channel = $derived(live.highlighted);
    const airing = $derived(nowAndNext(channel?.guideId ? $guideProgrammes.get(channel.guideId) : undefined, live.now));
    const details = $derived(
        airing.now
            ? [
                  channel?.name,
                  `${formatClock(airing.now.start)} – ${formatClock(airing.now.stop)}`,
                  airing.next && `Next: ${airing.next.title}`,
              ]
                  .filter(Boolean)
                  .join(" · ")
            : channel?.group,
    );

    const groupOptions = $derived(
        live.groups.map((group): TvOption => ({ label: group, selected: group === live.group, run: () => live.chooseGroup(group) })),
    );
    const sourceOptions = $derived<TvOption[]>([
        ...live.sources.map((source) => ({
            label: source.name,
            selected: source.id === live.source?.id,
            run: () => live.select(source),
        })),
        { label: "Manage sources", run: () => (managingSources = true) },
    ]);

    function channelOptions(target: LiveChannel): TvOption[] {
        const favourite = live.favourites.has(target.id);
        return [
            { label: "Watch", icon: Play, run: () => live.play(target) },
            {
                label: favourite ? "Remove from Favourites" : "Add to Favourites",
                icon: favourite ? StarOff : Star,
                run: () => live.toggleFavourite(target),
            },
        ];
    }

    function highlight(next: LiveChannel) {
        focused = next;
        live.highlight(next);
    }

    /** The guide's "Now" isn't a channel, so only what's inside a row can be held. */
    const onChannel = () => {
        const row = document.activeElement?.closest("[data-scroll-row]");
        return Boolean(row && channelArea?.contains(row) && focused && !topModal());
    };

    const hold = watchHold({
        canHold: onChannel,
        onPress: () => focused && live.play(focused),
        onHold: () => (options = focused),
    });

    onDestroy(claimKeys(hold.claim));
    onDestroy(hold.stop);
    onMount(() => live.start());
</script>

{#snippet notice(title: string, text: string, label: string, run: () => void)}
    <div class="flex h-dvh flex-col items-center justify-center bg-canvas text-center">
        <h1 class="text-[40px] font-semibold">{title}</h1>
        <p class="mt-2 mb-8 max-w-xl text-xl text-ink/65">{text}</p>
        <TvPill {label} primary autofocus onclick={run} />
    </div>
{/snippet}

{#if !live.settingsLoaded || (live.sources.length > 0 && !live.lineup && !live.error)}
    <PageLoading />
{:else if live.sources.length === 0}
    {@render notice("Watch live TV", "Add an M3U playlist or an Xtream Codes account.", "Add a source", () => (managingSources = true))}
{:else if !live.lineup}
    {@render notice("Couldn't load channels", live.error ?? "", "Try again", () => live.refresh())}
{:else}
    <div class="relative flex h-dvh flex-col overflow-clip bg-canvas pt-14 pr-16 pl-[116px]">
        <AmbientBackdrop src={logoUrl(channel?.logo)} />

        <div class="relative flex h-[92px] shrink-0 items-center gap-6">
            {#if channel}
                <span class="flex h-full w-[138px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-ink/6">
                    <ChannelLogo {channel} size="large" />
                </span>
                <div class="min-w-0">
                    <h1 class="truncate text-[36px] leading-tight font-semibold">{airing.now?.title || channel.name}</h1>
                    <p class="mt-1 truncate text-lg text-ink/65">{details}</p>
                </div>
            {/if}
        </div>

        <div class="relative mt-7 mb-5 flex shrink-0 items-center gap-3.5">
            <TvPill label={live.group} icon={ChevronDown} onclick={() => (choosing = "group")} />
            <TvPill label={live.source?.name ?? "Sources"} icon={Stream} onclick={() => (choosing = "source")} />
            <label class="flex h-13 w-[300px] items-center gap-2.5 rounded-full bg-ink/13 px-6.5" data-focus-ring>
                <Search size={22} class="shrink-0" />
                <input
                    type="text"
                    placeholder="Search channels"
                    class="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:text-ink/60"
                    value={$channelQuery}
                    oninput={(event) => channelQuery.set(event.currentTarget.value)}
                />
            </label>
            <TvPill label={live.status || "Refresh"} icon={Refresh} busy={live.busy} onclick={() => live.refresh()} />
        </div>

        <div bind:this={channelArea} class={["channels relative min-h-0 flex-1", { "-mr-16": live.layout === "guide" }]}>
            {#if live.channels.length === 0}
                <p class="pt-16 pr-16 text-center text-xl text-ink/65">No channels match</p>
            {:else}
                {#key live.view}
                    <Channels
                        channels={live.channels}
                        now={live.now}
                        onPlay={(next) => live.play(next)}
                        onMenu={(_, next) => (options = next)}
                        onHighlight={highlight}
                    />
                {/key}
            {/if}
        </div>
    </div>
{/if}

{#if choosing}
    <TvOptions
        title={choosing === "group" ? "Groups" : "Sources"}
        options={choosing === "group" ? groupOptions : sourceOptions}
        onClose={() => (choosing = null)}
    />
{/if}
{#if options}
    <TvOptions title={options.name} options={channelOptions(options)} onClose={() => (options = null)} />
{/if}
<SourcesModal bind:open={managingSources} onSaved={(saved) => live.select(saved, true)} onRemoved={(id) => live.removed(id)} />

<style>
    .channels {
        --text-xs: 0.875rem;
        --text-sm: 1rem;
    }
</style>
