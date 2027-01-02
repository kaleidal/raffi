<script lang="ts">
    import { onDestroy } from "svelte";
    import { ChevronLeft, ChevronRight } from "../../../lib/icons";
    import { claimKeys } from "../../../lib/tv/navigation/keyClaims";

    let {
        label,
        options,
        value,
        onChange,
    }: {
        label: string;
        options: { label: string; value: string }[];
        value: string;
        onChange: (value: string) => void;
    } = $props();

    let releaseKeys: (() => void) | undefined;

    const index = $derived(options.findIndex((option) => option.value === value));

    function step(by: number) {
        onChange(options[(index + by + options.length) % options.length].value);
    }

    function claim(event: KeyboardEvent) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return false;
        step(event.key === "ArrowRight" ? 1 : -1);
        return true;
    }

    function release() {
        releaseKeys?.();
        releaseKeys = undefined;
    }

    onDestroy(release);
</script>

<!-- Left and right go through the options in place, so there's no menu to open and come back from. -->
<button
    data-own-focus
    class="group flex h-14 w-full items-center justify-between gap-6 rounded-full px-6 text-left text-lg font-medium focus:bg-accent focus:text-on-accent"
    onfocus={() => (releaseKeys = claimKeys(claim))}
    onblur={release}
    onclick={() => step(1)}
>
    {label}
    <span class="flex min-w-0 items-center gap-2 opacity-65 group-focus:opacity-100">
        <ChevronLeft size={20} class="shrink-0 opacity-0 group-focus:opacity-100" />
        <span class="truncate">{options[index]?.label}</span>
        <ChevronRight size={20} class="shrink-0 opacity-0 group-focus:opacity-100" />
    </span>
</button>
