import type { CardRow, CardShape } from "./types";

/** TVs lay every page out as 1280 by 720. */
export const SCREEN = { width: 1280, height: 720 };

/** Where rows start and stop beside the side menu. */
const BESIDE_MENU = { left: 116, right: 48 };
/** The title page has no menu to leave room for. */
export const TITLE_EDGE = { left: 64, right: 64 };
const CARD_GAP = 16;
const HEADING_HEIGHT = 34;
const ROW_GAP = 24;
const SPARE_CARDS = 3;

const CARDS: Record<CardShape, { width: number; height: number }> = {
	wide: { width: 272, height: 153 },
	poster: { width: 132, height: 198 },
};

export const cardSize = (shape: CardShape) => CARDS[shape];

export const cardLeft = (shape: CardShape, index: number) => index * (CARDS[shape].width + CARD_GAP);

export const rowHeight = (shape: CardShape) => HEADING_HEIGHT + CARDS[shape].height;

/** How far down each row starts, from the top of the first one. */
export function rowTops(rows: CardRow[]) {
	let top = 0;
	return rows.map((row) => {
		const start = top;
		top += rowHeight(row.shape) + ROW_GAP;
		return start;
	});
}

/** The selected card sits at the start of the row, until the row's last cards are all in view. */
export function trackShift(shape: CardShape, count: number, column: number, edge = BESIDE_MENU) {
	const width = cardLeft(shape, count) - CARD_GAP;
	const inView = SCREEN.width - edge.left - edge.right;
	const lastStart = Math.ceil(Math.max(0, width - inView) / cardLeft(shape, 1));
	return cardLeft(shape, Math.min(column, lastStart));
}

/** The cards worth rendering: the ones on screen and a few on either side, ready to slide in. */
export function itemsInView<T>(shape: CardShape, items: T[], shift: number) {
	const step = cardLeft(shape, 1);
	const first = Math.max(0, Math.floor(shift / step) - SPARE_CARDS);
	const last = Math.ceil((shift + SCREEN.width) / step) + SPARE_CARDS;
	return items.slice(first, last).map((item, offset) => ({ item, index: first + offset }));
}
