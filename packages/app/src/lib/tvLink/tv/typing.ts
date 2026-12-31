import { tick } from "svelte";
import { router } from "../../stores/router";
import { moveFocusTo } from "../../tv/spatialNavigation";
import { isTextField } from "../../tv/textFields";
import { setShared } from "./broadcast";

const focusedField = () => {
	const element = document.activeElement;
	return element && isTextField(element) ? element : null;
};

const searchField = () => document.querySelector<HTMLInputElement>("[data-title-search]");

function shareField() {
	const field = focusedField();
	setShared(
		"field",
		field && {
			label: field.getAttribute("aria-label") || field.placeholder,
			value: field.type === "password" ? "" : field.value,
		},
	);
}

/** Tells other devices which text field the TV's remote is on, so they can offer their keyboard for it. */
export function shareTextField() {
	const events = ["focusin", "focusout", "input"] as const;
	/** While focus moves from one element to the next, neither has it yet. */
	const update = () => queueMicrotask(shareField);
	for (const event of events) document.addEventListener(event, update);
	shareField();
	return () => {
		for (const event of events) document.removeEventListener(event, update);
		setShared("field", null);
	};
}

/** Types into the field the TV is on, or searches when it isn't on one. */
export async function typeText(value: string) {
	let field = focusedField() ?? searchField();
	if (!field) {
		router.navigate("home");
		await tick();
		field = searchField();
	}
	if (!field) return;
	if (field !== document.activeElement) moveFocusTo(field);
	field.value = value;
	field.dispatchEvent(new InputEvent("input", { bubbles: true }));
}

export const submitField = () => focusedField()?.form?.requestSubmit();
