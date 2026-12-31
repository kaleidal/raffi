<script lang="ts">
    import type { TvTextField } from "../../lib/tvLink/protocol";

    let {
        field,
        onType,
        onSubmit,
    }: { field: TvTextField | null; onType: (value: string) => void; onSubmit: () => void } = $props();

    let input = $state<HTMLInputElement>();
    let text = $state("");

    /** Follows the TV until someone types here. */
    $effect(() => {
        const value = field?.value ?? "";
        if (document.activeElement !== input) text = value;
    });
</script>

<input
    bind:this={input}
    bind:value={text}
    type="text"
    placeholder={field?.label || "Search on the TV"}
    aria-label={field?.label || "Search on the TV"}
    spellcheck="false"
    autocomplete="off"
    class="min-h-11 w-full rounded-full bg-ink/8 px-5 outline-none placeholder:text-ink/40 focus:bg-ink/12"
    oninput={() => onType(text)}
    onkeydown={(event) => event.key === "Enter" && onSubmit()}
/>
