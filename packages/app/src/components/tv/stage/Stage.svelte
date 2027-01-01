<script lang="ts">
    import { onDestroy, tick, untrack } from "svelte";
    import { onBack } from "../../../lib/android/back";
    import { topModal } from "../../../lib/android/layers";
    import { menuOpen, openMenu } from "../../../lib/tv/menu/menu";
    import { watchHold } from "../../../lib/tv/navigation/holdOk";
    import { claimKeys } from "../../../lib/tv/navigation/keyClaims";
    import { selectCard } from "../../../lib/tv/stage/actions";
    import type { StageCursor } from "../../../lib/tv/stage/cursor.svelte";
    import { rowTops } from "../../../lib/tv/stage/layout";
    import { isTile, type CardRow, type StageItem, type StageRow as Row } from "../../../lib/tv/stage/types";
    import StageArt from "./StageArt.svelte";
    import StageInfo from "./StageInfo.svelte";
    import StageRow from "./StageRow.svelte";
    import StageScrollbar from "./StageScrollbar.svelte";
    import TitleOptions from "./TitleOptions.svelte";
    import type { TvOption } from "../controls/TvOptions.svelte";

    let {
        rows,
        rowCount = rows.length,
        cursor,
        onReach,
        onWatchingDropped,
        onListsChanged,
        moreOptions,
    }: {
        /** Never empty, and neither is any row in it. */
        rows: Row[];
        /** How many rows there will be, when some are still to load. */
        rowCount?: number;
        cursor: StageCursor;
        /** Called with where the selection is, so what comes after it can load. */
        onReach?: (rowId: string, column: number) => void;
        onWatchingDropped?: (imdbId: string) => void;
        onListsChanged?: () => void;
        /** What else can be done with a title in the given row. */
        moreOptions?: (item: StageItem, rowId: string) => TvOption[];
    } = $props();

    const SETTLE_MS = 180;
    const NEAR_END = 10;
    /** High enough for the next row's cards to show at the bottom. */
    const ROWS_TOP = 372;
    /** The featured title takes more room, and the first row only peeks in below it. */
    const ROWS_TOP_FEATURED = 544;
    const ROWS_BELOW = 2;

    let root: HTMLDivElement;
    let options = $state.raw<StageItem | null>(null);

    const cellsOf = (row: Row): { key: string }[] => (row.shape === "featured" ? row.buttons : row.items);

    const rowIndex = $derived(Math.max(0, rows.findIndex((row) => row.id === cursor.rowId)));
    const row = $derived(rows[rowIndex]);
    const column = $derived(cursor.columnIn(row.id, cellsOf(row)));
    const featured = $derived(row.shape === "featured" ? row : null);
    const item = $derived(row.shape === "featured" ? row.item : row.items[column]);

    const cardRows = $derived(rows.filter((entry): entry is CardRow => entry.shape !== "featured"));
    const tops = $derived(rowTops(cardRows));
    const activeCardRow = $derived(cardRows.findIndex((entry) => entry.id === row.id));
    const rowsTop = $derived(featured ? ROWS_TOP_FEATURED : ROWS_TOP - tops[activeCardRow]);

    /** What the big picture shows: it waits for the remote to rest, so running along a row doesn't load every title on the way. */
    let shown = $state.raw(untrack(() => ({ item, featured })));
    $effect(() => {
        const next = { item, featured };
        if (Boolean(featured) !== Boolean(untrack(() => shown).featured)) {
            shown = next;
            return;
        }
        const timer = setTimeout(() => (shown = next), SETTLE_MS);
        return () => clearTimeout(timer);
    });

    $effect(() => onReach?.(row.id, column));

    $effect(() => {
        if (row.shape !== "featured" && row.items.length - column < NEAR_END) row.onNearEnd?.();
    });

    $effect(() => {
        item;
        column;
        shown;
        // What was just set above may still have buttons to render.
        void tick().then(takeFocus);
    });

    function takeFocus() {
        if (!root || topModal()) return;
        const focused = document.activeElement;
        if (focused !== document.body && !root.contains(focused)) return;
        root.querySelector<HTMLElement>("[data-tv-autofocus]")?.focus({ preventScroll: true });
    }

    function moveTo(nextRow: Row, nextColumn: number) {
        cursor.place(nextRow.id, cellsOf(nextRow), nextColumn);
    }

    function step(rowDelta: number) {
        const next = rows[rowIndex + rowDelta];
        if (next) moveTo(next, cursor.columnIn(next.id, cellsOf(next)));
    }

    const hasFocus = () => root.contains(document.activeElement);

    const hold = watchHold({
        canHold: () => hasFocus() && !featured,
        onPress: () => selectCard(item),
        onHold: () => {
            if (isTile(item)) item.run();
            else options = item;
        },
    });

    function claim(event: KeyboardEvent) {
        if (hold.claim(event)) return true;
        if (!hasFocus()) return false;
        switch (event.key) {
            case "ArrowLeft":
                if (column > 0) moveTo(row, column - 1);
                else if (!event.repeat) openMenu();
                return true;
            case "ArrowRight":
                if (column < cellsOf(row).length - 1) moveTo(row, column + 1);
                return true;
            case "ArrowUp":
                step(-1);
                return true;
            case "ArrowDown":
                step(1);
                return true;
            default:
                return false;
        }
    }

    onDestroy(claimKeys(claim));
    onDestroy(hold.stop);

    /** Back first returns to the top of the page. */
    onDestroy(
        onBack(() => {
            if (rowIndex === 0 || $menuOpen || topModal()) return false;
            moveTo(rows[0], 0);
            return true;
        }),
    );
</script>

<div bind:this={root} class="relative h-dvh w-full overflow-clip bg-canvas select-none">
    <StageArt src={shown.item.background} featured={Boolean(shown.featured)} />

    {#key shown.item.key}
        <StageInfo item={shown.item} buttons={shown.featured?.buttons} selected={column} />
    {/key}

    <div class="rows absolute inset-x-0 top-0" style="transform: translateY({rowsTop}px)">
        {#each cardRows as entry, index (entry.id)}
            {#if index >= activeCardRow - 1 && index <= activeCardRow + ROWS_BELOW}
                <StageRow
                    row={entry}
                    top={tops[index]}
                    column={cursor.columnIn(entry.id, entry.items)}
                    active={index === activeCardRow}
                    passed={index < activeCardRow}
                    onSelect={(at) => {
                        moveTo(entry, at);
                        selectCard(entry.items[at]);
                    }}
                />
            {/if}
        {/each}
    </div>

    {#if rowCount > 1}
        <StageScrollbar index={rowIndex} count={rowCount} />
    {/if}
</div>

<TitleOptions bind:item={options} more={options ? moreOptions?.(options, row.id) : undefined} {onWatchingDropped} {onListsChanged} />

<style>
    .rows {
        transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
        will-change: transform;
    }

    @media (prefers-reduced-motion: reduce) {
        .rows {
            transition: none;
        }
    }
</style>
