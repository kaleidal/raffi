import type { Component } from "svelte";

export type StageTitle = { imdbId: string; type: "movie" | "series"; name: string; trailerId: string | null };

/** A title as the stage shows it: its own card in a row, and the page's big picture while it's selected. */
export type StageItem = {
	key: string;
	title: StageTitle;
	logo: string | null;
	background: string | null;
	description: string;
	facts: string;
	/** The card's picture. */
	image: string | null;
	/** What to carry on with, for titles that have been started. */
	watching: { season: number; episode: number; progress: number | null } | null;
};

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
	items: StageItem[];
	/** Called as the selection nears the end of the row. */
	onNearEnd?: () => void;
};

/** One title over the whole screen, with its own buttons. */
export type FeaturedRow = { id: string; shape: "featured"; item: StageItem; buttons: StageButton[] };

export type StageRow = CardRow | FeaturedRow;
