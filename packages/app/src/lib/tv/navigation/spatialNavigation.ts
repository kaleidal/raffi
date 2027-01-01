import { AUTOFOCUS, firstCandidate, isNavigable, nearest, type Direction } from "./focusTargets";
import { isClaimed } from "./keyClaims";
import { activeLayer, isModalLayer } from "../../android/layers";
import { focusWithoutKeyboard, isQuiet, isTextField, raiseKeyboard } from "./textFields";

const DIRECTIONS: Record<string, Direction> = {
	ArrowUp: "up",
	ArrowDown: "down",
	ArrowLeft: "left",
	ArrowRight: "right",
};

const AUTOFOCUS_WAIT_FRAMES = 90;

function focusElement(element: HTMLElement) {
	if (isTextField(element)) focusWithoutKeyboard(element);
	else element.focus({ preventScroll: true });
}

/**
 * Moving with the remote centres the new item; focus the app places by itself
 * (a page's default button, focus handed back after a dialog) only scrolls if
 * the item isn't already in view. Something pinned to the side of its row is
 * always in view sideways, so it's the row that gets centred.
 */
export function moveFocusTo(element: HTMLElement, block: ScrollLogicalPosition = "center") {
	focusElement(element);
	const target = element.closest("[data-pinned]")?.parentElement ?? element;
	target.scrollIntoView({ block, inline: "nearest", behavior: "smooth" });
}

/** Dialogs and menus focus their own surface when they open; the remote still has to pick something inside. */
function focusedWithin(layer: HTMLElement) {
	const focused = document.activeElement;
	const isItem = focused instanceof HTMLElement && focused !== layer && focused.tabIndex >= 0;
	return isItem && layer.contains(focused) ? focused : null;
}

/** While typing, left and right move the caret until it reaches the edge of the text. */
function keepsArrowKey(element: HTMLElement, direction: Direction) {
	if (!isTextField(element) || isQuiet(element)) return false;
	const { selectionStart, selectionEnd, value } = element;
	if (selectionStart === null || selectionEnd === null) return false;
	if (direction === "left") return selectionStart > 0;
	if (direction === "right") return selectionEnd < value.length;
	return false;
}

/** OK on a resting text field raises its keyboard; buttons, links and inputs act on Enter themselves; anything else needs a click. */
function activate(element: HTMLElement) {
	if (isTextField(element)) {
		if (!isQuiet(element)) return false;
		raiseKeyboard(element);
		return true;
	}
	if (element instanceof HTMLButtonElement || element instanceof HTMLAnchorElement || element instanceof HTMLInputElement) {
		return false;
	}
	element.click();
	return true;
}

/** Runs in the capture phase, so dialogs that stop key propagation still navigate. */
function handleKeydown(event: KeyboardEvent, onLeftEdge: () => void) {
	if (isClaimed(event)) {
		event.preventDefault();
		event.stopPropagation();
		return;
	}

	const layer = activeLayer();
	const current = focusedWithin(layer);
	const direction = DIRECTIONS[event.key];

	if (direction) {
		if (current && keepsArrowKey(current, direction)) return;
		event.preventDefault();
		const next = current ? nearest(current, direction, layer) : firstCandidate(layer);
		if (next) moveFocusTo(next);
		else if (direction === "left" && layer === document.body && !event.repeat) onLeftEdge();
		return;
	}

	if (event.key === "Enter" && current && activate(current)) {
		event.preventDefault();
	}
}

/**
 * Puts focus inside the layer right away, then moves it to the preferred element
 * if that renders a little later, as long as the remote hasn't been touched since.
 */
export function focusWhenReady(layer: HTMLElement) {
	let frames = 0;
	let placeholder: HTMLElement | null = null;
	const attempt = () => {
		if (!layer.isConnected) return;
		const focused = focusedWithin(layer);
		if (focused && focused !== placeholder) return;
		const preferred = layer.querySelector<HTMLElement>(AUTOFOCUS);
		if (preferred && isNavigable(preferred)) {
			moveFocusTo(preferred, "nearest");
			return;
		}
		if (!focused) {
			placeholder = firstCandidate(layer);
			if (placeholder) focusElement(placeholder);
		}
		frames += 1;
		if (frames < AUTOFOCUS_WAIT_FRAMES) requestAnimationFrame(attempt);
	};
	requestAnimationFrame(attempt);
}

/** Remembers what was focused under each modal so closing it hands focus back. */
function trackModals() {
	const returnFocus = new Map<Node, HTMLElement | null>();
	let before: EventTarget | null = null;
	document.addEventListener("focusin", (event) => (before = event.relatedTarget));
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			mutation.addedNodes.forEach((node) => {
				if (!isModalLayer(node)) return;
				node.dataset.tvModal = "";
				// Most dialogs have already focused themselves by now.
				const previous = node.contains(document.activeElement) ? before : document.activeElement;
				returnFocus.set(node, previous instanceof HTMLElement && previous !== document.body ? previous : null);
				focusWhenReady(node);
			});
			mutation.removedNodes.forEach((node) => {
				if (!returnFocus.has(node)) return;
				const previous = returnFocus.get(node);
				returnFocus.delete(node);
				if (previous?.isConnected && isNavigable(previous)) moveFocusTo(previous, "nearest");
				else focusWhenReady(activeLayer());
			});
		}
	}).observe(document.body, { childList: true });
}

/** `onLeftEdge` runs when Left is pressed on a page with nothing further left. */
export function startSpatialNavigation(onLeftEdge: () => void) {
	window.addEventListener("keydown", (event) => handleKeydown(event, onLeftEdge), true);
	trackModals();
}
