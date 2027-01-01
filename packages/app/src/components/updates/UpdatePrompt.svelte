<script lang="ts">
    import { onMount } from "svelte";
    import { formatReleaseNotes } from "../../lib/shell/updateNotes";
    import { router } from "../../lib/stores/router";
    import { updateStatus } from "../../lib/updates/status";
    import { listenForTestUpdate } from "../../lib/updates/testUpdate";
    import { allowUpdates, followUpdates, installLabel, installUpdate } from "../../lib/updates/updates";
    import Button from "../common/controls/Button.svelte";
    import Dialog from "../common/dialog/Dialog.svelte";

    const REMIND_MS = 30 * 60 * 1000;
    const DECLINED_KEY = "raffi_updates_declined";

    let postponed = $state(false);
    let declined = $state(localStorage.getItem(DECLINED_KEY) === "true");
    let reminder: ReturnType<typeof setTimeout> | undefined;

    const ready = $derived($updateStatus.downloaded && $router.page !== "player" && $router.page !== "live-player");
    const asksPermission = $derived($updateStatus.needsPermission && !declined);
    const asksToInstall = $derived(!$updateStatus.needsPermission && !$updateStatus.installsItself && !postponed);

    onMount(() => {
        const stopFollowing = followUpdates();
        const stopTestUpdate = listenForTestUpdate();
        return () => {
            stopFollowing?.();
            stopTestUpdate();
            clearTimeout(reminder);
        };
    });

    function postpone() {
        postponed = true;
        clearTimeout(reminder);
        reminder = setTimeout(() => (postponed = false), REMIND_MS);
    }

    /** Settings still offers it, so this is only ever asked once. */
    function decline() {
        declined = true;
        localStorage.setItem(DECLINED_KEY, "true");
    }

    function install() {
        postponed = true;
        installUpdate();
    }
</script>

{#if ready && asksPermission}
    <Dialog title="Let Raffi update itself" onClose={decline} class="max-w-lg">
        <p class="text-ink/70">Android asks you once. After that, Raffi can install new versions as they come out.</p>

        {#snippet actions()}
            <Button onclick={decline}>Not now</Button>
            <Button variant="primary" data-tv-autofocus onclick={allowUpdates}>Allow updates</Button>
        {/snippet}
    </Dialog>
{:else if ready && asksToInstall}
    <Dialog
        title={$updateStatus.version ? `Raffi ${$updateStatus.version} is ready` : "Update ready"}
        onClose={postpone}
        class="max-w-lg"
    >
        <div class="release-notes-content min-h-0 overflow-y-auto text-sm text-ink/70">
            {@html formatReleaseNotes($updateStatus.notes || "Release notes unavailable.")}
        </div>

        {#snippet actions()}
            <Button onclick={postpone}>Later</Button>
            <Button variant="primary" data-tv-autofocus onclick={install}>{installLabel}</Button>
        {/snippet}
    </Dialog>
{/if}
