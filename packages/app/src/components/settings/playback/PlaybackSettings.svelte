<script lang="ts">
	import Toggle from "../../common/controls/Toggle.svelte";
	import SettingRow from "../SettingRow.svelte";
	import { enableRPC, disableRPC } from "../../../lib/shell/rpc";
	import { isDesktopPlatform, isTvPlatform } from "../../../lib/shell/platform";
	import { autoSkipIntros, miniPlayerOnMinimize, oneClickPlay, tvControlAllowed } from "../../../lib/stores/playbackPreferences";
	import { allowLocalNetwork } from "../../../lib/streams/limboLan";
	import { forgetAllDevices } from "../../../lib/tvLink/deviceKeys";

	let discordRpcEnabled = $state(localStorage.getItem("discord_rpc_enabled") !== "false");

	async function setTvControl(allowed: boolean) {
		if (allowed) await allowLocalNetwork();
		else forgetAllDevices();
		tvControlAllowed.set(allowed);
	}

	function setDiscordRpc(enabled: boolean) {
		discordRpcEnabled = enabled;
		localStorage.setItem("discord_rpc_enabled", String(enabled));
		if (enabled) enableRPC();
		else disableRPC();
	}
</script>

<SettingRow title="One-click play" description="Starts the best source right away. Turn off to pick one yourself every time.">
	<Toggle checked={$oneClickPlay} label="One-click play" onChange={(value) => oneClickPlay.set(value)} />
</SettingRow>

<SettingRow title="Skip intros and recaps" description="Jumps past detected intro and recap chapters.">
	<Toggle checked={$autoSkipIntros} label="Skip intros and recaps" onChange={(value) => autoSkipIntros.set(value)} />
</SettingRow>

{#if isTvPlatform}
	<SettingRow title="Control from other devices" description="Lets Raffi on your computer or phone play and search on this TV.">
		<Toggle checked={$tvControlAllowed} label="Control from other devices" onChange={setTvControl} />
	</SettingRow>
{/if}

{#if isDesktopPlatform}
	<SettingRow title="Mini player on minimize" description="Keeps playback in a small window on top while Raffi is minimized.">
		<Toggle checked={$miniPlayerOnMinimize} label="Mini player on minimize" onChange={(value) => miniPlayerOnMinimize.set(value)} />
	</SettingRow>

	<SettingRow title="Discord Rich Presence" description="Lets friends see what you're watching.">
		<Toggle checked={discordRpcEnabled} label="Discord Rich Presence" onChange={setDiscordRpc} />
	</SettingRow>
{/if}
