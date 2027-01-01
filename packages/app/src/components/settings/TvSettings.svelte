<script lang="ts">
	import { fade } from "svelte/transition";
	import { portal } from "../common/portal";
	import SettingsSectionContent from "./SettingsSectionContent.svelte";
	import { SECTIONS, sectionFor } from "./sections";
	import { closeSettings, settingsView, type SettingsSection } from "../../lib/stores/settings";

	let content = $state.raw<HTMLDivElement>();
	let insideSection = $state(false);

	const current = $derived(sectionFor($settingsView));

	function show(section: SettingsSection) {
		if (!$settingsView || section === current.id) return;
		settingsView.set({ ...$settingsView, section });
		content?.scrollTo({ top: 0 });
	}

	function closeOnEscape(event: KeyboardEvent) {
		if (event.key === "Escape") closeSettings();
	}
</script>

{#if $settingsView}
	<div
		use:portal
		class="fixed inset-0 z-400 flex gap-18 bg-canvas pl-16 text-ink"
		transition:fade={{ duration: 200 }}
		onkeydown={closeOnEscape}
		role="dialog"
		aria-modal="true"
		aria-label="Settings"
		tabindex="-1"
	>
		<nav class="w-[248px] shrink-0 pt-14">
			<h1 class="pb-7 text-[40px] leading-tight font-semibold">Settings</h1>
			<div class="-ml-5 flex flex-col gap-1">
				{#each SECTIONS as section (section.id)}
					<!-- From inside a section, Left only leads back to its own name, so passing by another one doesn't open it. -->
					<button
						data-own-focus
						data-tv-autofocus={section.id === current.id || undefined}
						class="flex h-13 items-center gap-4 rounded-full px-5 text-left text-lg font-medium focus:bg-accent focus:text-on-accent {section.id ===
						current.id
							? 'text-ink'
							: 'text-ink/55'}"
						inert={insideSection && section.id !== current.id}
						aria-current={section.id === current.id ? "page" : undefined}
						onfocus={() => show(section.id)}
					>
						<section.icon size={22} strokeWidth={2} />
						{section.label}
					</button>
				{/each}
			</div>
		</nav>

		<div
			bind:this={content}
			class="sections no-scrollbar min-w-0 flex-1 overflow-y-auto pt-16 pr-16 pb-14"
			onfocusin={() => (insideSection = true)}
			onfocusout={() => (insideSection = false)}
		>
			{#key current.id}
				<div class="max-w-[820px]" in:fade={{ duration: 160 }}>
					<SettingsSectionContent section={current.id} addonFilter={$settingsView.addonFilter} />
				</div>
			{/key}
		</div>
	</div>
{/if}

<style>
	/* The same settings as everywhere else, sized to be read from a sofa. */
	.sections {
		--spacing: 0.29rem;
		--text-xs: 0.9375rem;
		--text-sm: 1.0625rem;
		--text-base: 1.1875rem;
		--text-lg: 1.375rem;
		--text-xl: 1.5rem;
		font-size: var(--text-base);
	}
</style>
