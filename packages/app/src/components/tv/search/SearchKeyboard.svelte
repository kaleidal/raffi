<script lang="ts">
    import { Delete, Mic, Space } from "@lucide/svelte";

    let {
        autofocus,
        onKey,
        onDelete,
        onVoice,
    }: { autofocus: boolean; onKey: (key: string) => void; onDelete: () => void; onVoice: () => void } = $props();

    const KEYS = [..."abcdefghijklmnopqrstuvwxyz1234567890"];
    const key = "h-12 rounded-xl text-[21px] font-medium text-ink/78 focus:bg-accent focus:text-on-accent";
    const wideKey = "col-span-2 mt-2.5 flex h-12 items-center justify-center rounded-full bg-ink/10 text-ink/78 focus:bg-accent focus:text-on-accent";
</script>

<div class="grid grid-cols-6 gap-x-[7px] gap-y-1.5">
    {#each KEYS as letter, index (letter)}
        <button data-own-focus data-tv-autofocus={(autofocus && index === 0) || undefined} class={key} onclick={() => onKey(letter)}>{letter}</button>
    {/each}
    <button data-own-focus class={wideKey} aria-label="Space" onclick={() => onKey(" ")}><Space size={22} /></button>
    <button data-own-focus class={wideKey} aria-label="Delete" onclick={onDelete}><Delete size={22} /></button>
    <button data-own-focus class={wideKey} aria-label="Search by voice" onclick={onVoice}><Mic size={22} /></button>
</div>
