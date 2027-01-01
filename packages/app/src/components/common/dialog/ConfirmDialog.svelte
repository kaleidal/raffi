<script lang="ts">
    import { confirmation } from "../../../lib/shell/confirm";
    import { isTvPlatform } from "../../../lib/shell/platform";
    import Button from "../controls/Button.svelte";
    import Dialog from "./Dialog.svelte";
</script>

<!-- Enter goes through with it on a keyboard. A remote starts on Cancel, where an accidental second press does no harm. -->
{#if $confirmation}
    <Dialog title={$confirmation.question} onClose={() => $confirmation?.answer(false)} class="max-w-[420px]">
        {#snippet actions()}
            <Button data-tv-autofocus onclick={() => $confirmation?.answer(false)}>Cancel</Button>
            <Button data-autofocus={!isTvPlatform || undefined} variant="danger" onclick={() => $confirmation?.answer(true)}>{$confirmation.action}</Button>
        {/snippet}
    </Dialog>
{/if}
