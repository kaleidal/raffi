<script lang="ts">
    import Dialog from "../common/dialog/Dialog.svelte";
    import { dismissPairing, pairingCode } from "../../lib/tvLink/tv/pairing";
</script>

{#if $pairingCode}
    <Dialog title="Enter this code on your computer" onClose={dismissPairing} class="max-w-xl">
        <div class="grid grid-cols-6 gap-3" aria-label={$pairingCode}>
            {#each $pairingCode as digit}
                <span class="flex h-24 items-center justify-center rounded-2xl bg-ink/8 text-5xl font-semibold tabular-nums">{digit}</span>
            {/each}
        </div>
    </Dialog>
{/if}
