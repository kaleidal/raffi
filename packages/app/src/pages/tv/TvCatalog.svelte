<script module lang="ts">
    import { CatalogFeed } from "../../lib/tv/stage/catalogFeed.svelte";

    const feeds = { movies: new CatalogFeed("movie"), shows: new CatalogFeed("series") };
</script>

<script lang="ts">
    import { untrack } from "svelte";
    import PageLoading from "../../components/common/loading/PageLoading.svelte";
    import Stage from "../../components/tv/stage/Stage.svelte";
    import StageFailed from "../../components/tv/stage/StageFailed.svelte";
    import { router } from "../../lib/stores/router";
    import { cursorFor } from "../../lib/tv/stage/cursor.svelte";
    import { titleItem } from "../../lib/tv/stage/items";
    import type { CardRow } from "../../lib/tv/stage/types";

    const page = $derived($router.page === "shows" ? "shows" : "movies");
    const feed = $derived(feeds[page]);

    const POPULAR = { movies: "Popular movies", shows: "Popular shows" };
    const LABELS: Record<string, string> = { "Sci-Fi": "Science fiction", "Reality-TV": "Reality" };

    const rowId = (genre: string | null) => genre ?? "popular";

    const rows = $derived<CardRow[]>(
        feed.rows
            .filter((row) => row.titles.length > 0)
            .map((row) => ({
                id: rowId(row.genre),
                title: row.genre ? (LABELS[row.genre] ?? row.genre) : POPULAR[page],
                shape: "poster",
                items: row.titles.map(titleItem),
                onNearEnd: () => void row.loadMore(),
            })),
    );
    const failed = $derived(feed.rows[0].failed);

    const reach = (id: string) => feed.reach(feed.rows.find((row) => rowId(row.genre) === id)!.genre);

    $effect(() => {
        const current = feed;
        untrack(() => current.reach(null));
    });
</script>

{#if rows.length > 0}
    {#key page}
        <Stage {rows} rowCount={feed.rows.length} cursor={cursorFor(page)} onReach={reach} />
    {/key}
{:else if failed}
    <StageFailed onRetry={() => feed.reach(null)} />
{:else}
    <PageLoading />
{/if}
