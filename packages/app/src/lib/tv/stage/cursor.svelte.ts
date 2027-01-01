import type { Route } from "../../stores/router";

type Spot = { key: string; index: number };

/**
 * Where the remote is on a page of rows. Each row remembers its own place, by title rather than by position,
 * so the selection stays put when rows load or reorder.
 */
export class StageCursor {
	rowId = $state<string | null>(null);
	private spots = $state.raw<Record<string, Spot>>({});

	columnIn(rowId: string, cells: { key: string }[]) {
		const spot = this.spots[rowId];
		if (!spot) return 0;
		const index = cells.findIndex((cell) => cell.key === spot.key);
		return index >= 0 ? index : Math.max(0, Math.min(spot.index, cells.length - 1));
	}

	place(rowId: string, cells: { key: string }[], index: number) {
		this.rowId = rowId;
		this.spots = { ...this.spots, [rowId]: { key: cells[index].key, index } };
	}

	reset() {
		this.rowId = null;
		this.spots = {};
	}
}

const cursors = {
	home: new StageCursor(),
	movies: new StageCursor(),
	shows: new StageCursor(),
	lists: new StageCursor(),
};

export type StagePage = keyof typeof cursors;

export const isStagePage = (page: Route): page is StagePage => page in cursors;

/** Kept between visits, so coming back from a title lands on the card it was opened from. */
export const cursorFor = (page: StagePage) => cursors[page];
