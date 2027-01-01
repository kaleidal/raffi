import type { Component } from "svelte";

export type StageTitle = { imdbId: string; type: "movie" | "series"; name: string; trailerId: string | null };

/** What the top of the page shows for the selected card. */
type StageFace = {
	key: string;
	name: string;
	logo: string | null;
	background: string | null;
	description: string;
	facts: string;
};

/** A title as the stage shows it: its own card in a row, and the page's big picture while it's selected. */
export type StageItem = StageFace & {
	title: StageTitle;
	/** The card's picture. */
	image: string | null;
	/** What to carry on with, for titles that have been started. */
	watching: { season: number; episode: number; progress: number | null } | null;
};

/** A card that does something, like starting a new list, instead of standing for a title. */
export type StageTile = StageFace & { icon: Component<{ size?: number }>; run: () => void };

export type StageCard = StageItem | StageTile;

export const isTile = (card: StageCard): card is StageTile => "run" in card;

export type StageButton = {
	key: string;
	label: string;
	icon?: Component<{ size?: number; fill?: string }>;
	run: () => void;
};

export type CardShape = "wide" | "poster";

export type CardRow = {
	id: string;
	title: string;
	shape: CardShape;
	items: StageCard[];
	/** Called as the selection nears the end of the row. */
	onNearEnd?: () => void;
};

/** One title over the whole screen, with its own buttons. */
export type FeaturedRow = { id: string; shape: "featured"; item: StageItem; buttons: StageButton[] };

export type StageRow = CardRow | FeaturedRow;
