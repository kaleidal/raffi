<script lang="ts">
	import type { Component } from "svelte";
	import AboutSettings from "./about/AboutSettings.svelte";
	import AccountSettings from "./account/AccountSettings.svelte";
	import AddonsSettings from "./addons/AddonsSettings.svelte";
	import AppearanceSettings from "./appearance/AppearanceSettings.svelte";
	import LibrarySettings from "./library/LibrarySettings.svelte";
	import LiveTvSettings from "./live/LiveTvSettings.svelte";
	import PlaybackSettings from "./playback/PlaybackSettings.svelte";
	import StreamingSettings from "./streaming/StreamingSettings.svelte";
	import type { AddonResourceFilter, SettingsSection } from "../../lib/stores/settings";

	let { section, addonFilter }: { section: SettingsSection; addonFilter: AddonResourceFilter } = $props();

	const pages: Record<Exclude<SettingsSection, "addons">, Component> = {
		account: AccountSettings,
		appearance: AppearanceSettings,
		playback: PlaybackSettings,
		streaming: StreamingSettings,
		live: LiveTvSettings,
		library: LibrarySettings,
		about: AboutSettings,
	};
</script>

{#if section === "addons"}
	<AddonsSettings filter={addonFilter} />
{:else}
	{@const Page = pages[section]}
	<Page />
{/if}
