<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { ArrowUp, Dices, Pencil, Plus, Settings2, Trash, X } from "@lucide/svelte";
    import PageLoading from "../../components/common/loading/PageLoading.svelte";
    import TvOptions, { type TvOption } from "../../components/tv/controls/TvOptions.svelte";
    import TvPill from "../../components/tv/controls/TvPill.svelte";
    import TvPrompt from "../../components/tv/controls/TvPrompt.svelte";
    import Stage from "../../components/tv/stage/Stage.svelte";
    import { mapMetaToPopular } from "../../lib/home/metaToTitle";
    import { getCachedMetaData } from "../../lib/library/metaCache";
    import type { PopularTitleMeta } from "../../lib/library/types/popular_types";
    import { openTitlePage } from "../../lib/tv/stage/actions";
    import { cursorFor } from "../../lib/tv/stage/cursor.svelte";
    import { titleItem } from "../../lib/tv/stage/items";
    import type { CardRow, StageItem, StageTile } from "../../lib/tv/stage/types";
    import { loadLists } from "../lists/dataLoader";
    import { createNewList, handleDeleteList, removeItem, renameList, reorderLists } from "../lists/listActions";
    import { listItemsMap, lists, selectedListId } from "../lists/listsState";
    import type { ExtendedListItem, List } from "../lists/types";

    const LOAD_AHEAD = 4;
    const NEW_LIST = "new-list";

    const cursor = cursorFor("lists");

    let loaded = $state(false);
    /** Lists only keep a title's id and poster; the rest is filled in as the remote gets near it. */
    let titles = $state.raw<Record<string, PopularTitleMeta>>({});
    let managed = $state.raw<List | null>(null);
    let naming = $state.raw<List | typeof NEW_LIST | null>(null);

    const itemsIn = (listId: string) => $listItemsMap[listId] ?? [];

    function card(item: ExtendedListItem): StageItem {
        const type = item.type === "series" ? "series" : "movie";
        const shown = titleItem(titles[item.imdb_id] ?? { imdb_id: item.imdb_id, type, name: "", popularities: {} });
        return { ...shown, image: item.poster || shown.image };
    }

    function manageTile(list: List): StageTile {
        const count = itemsIn(list.list_id).length;
        return {
            key: `manage:${list.list_id}`,
            name: list.name,
            logo: null,
            background: titles[itemsIn(list.list_id)[0]?.imdb_id]?.background ?? null,
            description: count === 0 ? "Use Add to list on any title to save it here." : "",
            facts: count === 0 ? "Nothing here yet" : `${count} ${count === 1 ? "title" : "titles"}`,
            icon: Settings2,
            run: () => (managed = list),
        };
    }

    const newListTile: StageTile = {
        key: NEW_LIST,
        name: "New list",
        logo: null,
        background: null,
        description: "Keep what you want to watch in one place.",
        facts: "",
        icon: Plus,
        run: () => (naming = NEW_LIST),
    };

    const rows = $derived<CardRow[]>([
        ...$lists.map((list): CardRow => ({
            id: list.list_id,
            title: list.name,
            shape: "poster",
            items: [...itemsIn(list.list_id).map(card), manageTile(list)],
        })),
        { id: NEW_LIST, title: "New list", shape: "poster", items: [newListTile] },
    ]);

    async function fill({ imdb_id, type }: ExtendedListItem) {
        if (titles[imdb_id]) return;
        const found = await getCachedMetaData(imdb_id, type);
        if (found?.meta) titles = { ...titles, [imdb_id]: mapMetaToPopular(found.meta) };
    }

    function reach(listId: string, column: number) {
        untrack(() => {
            const near = itemsIn(listId).slice(Math.max(0, column - 1), column + LOAD_AHEAD);
            for (const item of [...near, ...itemsIn(listId).slice(0, 1)]) void fill(item);
        });
    }

    function manageOptions(list: List): TvOption[] {
        const items = itemsIn(list.list_id);
        const index = $lists.indexOf(list);
        return [
            ...(items.length > 1
                ? [{ label: "Pick something at random", icon: Dices, run: () => openTitlePage(card(items[Math.floor(Math.random() * items.length)]).title) }]
                : []),
            { label: "Rename", icon: Pencil, run: () => (naming = list) },
            ...(index > 0 ? [{ label: "Move up", icon: ArrowUp, run: () => void reorderLists(index, index - 1) }] : []),
            { label: "Delete list", icon: Trash, run: () => void handleDeleteList(list.list_id) },
        ];
    }

    const titleOptions = (item: StageItem, listId: string): TvOption[] => [
        { label: "Remove from this list", icon: X, run: () => void removeItem(listId, item.title.imdbId) },
    ];

    async function saveName(name: string) {
        if (naming && naming !== NEW_LIST) {
            await renameList(naming.list_id, name);
            return;
        }
        await createNewList(name);
        cursor.rowId = $selectedListId;
    }

    onMount(async () => {
        await loadLists();
        loaded = true;
    });
</script>

{#if !loaded}
    <PageLoading />
{:else if $lists.length === 0}
    <div class="flex h-dvh flex-col items-center justify-center bg-canvas text-center">
        <h1 class="text-[40px] font-semibold">Start a list</h1>
        <p class="mt-2 mb-8 text-xl text-ink/65">Keep what you want to watch in one place.</p>
        <TvPill label="New list" icon={Plus} primary autofocus onclick={() => (naming = NEW_LIST)} />
    </div>
{:else}
    <Stage {rows} {cursor} onReach={reach} onListsChanged={loadLists} moreOptions={titleOptions} />
{/if}

{#if managed}
    <TvOptions title={managed.name} options={manageOptions(managed)} onClose={() => (managed = null)} />
{/if}
{#if naming}
    <TvPrompt
        title={naming === NEW_LIST ? "New list" : "Rename list"}
        value={naming === NEW_LIST ? "" : naming.name}
        placeholder="Watch later"
        action={naming === NEW_LIST ? "Create" : "Save"}
        onSubmit={saveName}
        onClose={() => (naming = null)}
    />
{/if}
