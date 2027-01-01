<script module lang="ts">
    import { HomeFeed } from "../../lib/home/homeFeed.svelte";

    /** Outlives the page, so coming back to Home shows it at once, with the same featured title. */
    const feed = new HomeFeed();
</script>

<script lang="ts">
    import { onMount } from "svelte";
    import { Play } from "@lucide/svelte";
    import PageLoading from "../../components/common/loading/PageLoading.svelte";
    import Stage from "../../components/tv/stage/Stage.svelte";
    import StageFailed from "../../components/tv/stage/StageFailed.svelte";
    import type { PopularTitleMeta } from "../../lib/library/types/popular_types";
    import { openTitlePage, playTitle } from "../../lib/tv/stage/actions";
    import { cursorFor } from "../../lib/tv/stage/cursor.svelte";
    import { titleItem, watchingItem } from "../../lib/tv/stage/items";
    import type { CardRow, FeaturedRow, StageRow } from "../../lib/tv/stage/types";

    const WATCHING_BATCH = 24;

    let watchingShown = $state(WATCHING_BATCH);

    function featuredRow(title: PopularTitleMeta): FeaturedRow {
        const item = titleItem(title);
        return {
            id: "featured",
            shape: "featured",
            item,
            buttons: [
                { key: "play", label: "Play", icon: Play, run: () => void playTitle(item.title) },
                { key: "details", label: "Details", run: () => openTitlePage(item.title) },
            ],
        };
    }

    const posters = (id: string, title: string, titles: PopularTitleMeta[]): CardRow => ({
        id,
        title,
        shape: "poster",
        items: titles.map(titleItem),
    });

    const featured = $derived(feed.featured && featuredRow(feed.featured));
    const watching = $derived<CardRow>({
        id: "watching",
        title: "Jump back into it",
        shape: "wide",
        items: feed.watching.slice(0, watchingShown).map(watchingItem),
        onNearEnd: () => {
            if (watchingShown < feed.watching.length) watchingShown += WATCHING_BATCH;
        },
    });
    const popular = $derived(posters("popular", "Popular", feed.popular));
    const recommended = $derived(posters("recommended", "Recommended for you", feed.recommendations));
    const fromAddons = $derived(feed.addonSections.map(({ id, title, titles }) => posters(`addon:${id}`, title, titles)));

    const rows = $derived<StageRow[]>([
        ...(featured ? [featured] : []),
        ...[watching, popular, recommended, ...fromAddons].filter((row) => row.items.length > 0),
    ]);

    onMount(() => feed.start());
</script>

{#if rows.length > 0 && feed.ready}
    <Stage {rows} cursor={cursorFor("home")} onWatchingDropped={(imdbId) => feed.dropWatching(imdbId)} />
{:else if feed.ready}
    <StageFailed onRetry={() => feed.load()} />
{:else}
    <PageLoading />
{/if}
