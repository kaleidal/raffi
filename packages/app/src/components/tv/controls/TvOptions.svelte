<script lang="ts" module>
    import type { Component } from "svelte";

    export type TvOption = { label: string; icon?: Component<{ size?: number }>; selected?: boolean; run: () => void };
</script>

<script lang="ts">
    import { Check } from "../../../lib/icons";
    import Dialog from "../../common/dialog/Dialog.svelte";

    let { title, options, onClose }: { title?: string; options: TvOption[]; onClose: () => void } = $props();

    const first = $derived(Math.max(0, options.findIndex((option) => option.selected)));

    function choose(option: TvOption) {
        onClose();
        option.run();
    }
</script>

<Dialog {title} {onClose} class="max-h-[600px] max-w-[440px]">
    <div class="no-scrollbar -mx-4 -mb-3 flex min-h-0 flex-col gap-1 overflow-y-auto">
        {#each options as option, index (index)}
            <button
                data-own-focus
                data-tv-autofocus={index === first || undefined}
                class="flex h-14 shrink-0 items-center gap-3.5 rounded-full px-5 text-left text-lg font-medium text-ink/80 focus:bg-accent focus:text-on-accent"
                aria-pressed={option.selected}
                onclick={() => choose(option)}
            >
                {#if option.icon}
                    <option.icon size={20} />
                {/if}
                <span class="min-w-0 flex-1 truncate">{option.label}</span>
                {#if option.selected}
                    <Check size={20} class="shrink-0" />
                {/if}
            </button>
        {/each}
    </div>
</Dialog>
