<script lang="ts" module>
    export type Problem = {
        title: string;
        details: string;
        actions: { label: string; external?: boolean; run: () => void }[];
        onDownloadDesktop?: () => void;
    };
</script>

<script lang="ts">
    import { fly } from "svelte/transition";
    import { ExternalLink, MonitorDown } from "@lucide/svelte";

    let { problem }: { problem: Problem } = $props();
</script>

<div class="flex max-w-xl flex-col items-center gap-6 text-center" in:fly={{ y: 10, duration: 320 }}>
    <div>
        <h1 class="text-[clamp(24px,2vw,34px)] leading-tight font-semibold text-balance">{problem.title}</h1>
        {#if problem.details}
            <p class="mt-2 text-[clamp(15px,1.3vw,18px)] text-pretty text-ink/65">{problem.details}</p>
        {/if}
    </div>
    <div class="flex flex-wrap items-center justify-center gap-3">
        {#each problem.actions as action, index (action.label)}
            <button
                data-tv-autofocus={index === 0 || undefined}
                class="flex items-center justify-center gap-2 rounded-full px-7 py-3 text-[clamp(15px,1.3vw,18px)] font-semibold whitespace-nowrap transition-colors {index === 0
                    ? 'bg-accent text-on-accent hover:bg-accent/85'
                    : 'bg-ink/10 text-ink hover:bg-ink/16'}"
                onclick={action.run}
            >
                {action.label}
                {#if action.external}<ExternalLink size={16} strokeWidth={2} />{/if}
            </button>
        {/each}
    </div>
    {#if problem.onDownloadDesktop}
        <button
            class="flex items-center gap-2 px-3 py-2 text-sm font-medium text-ink/60 transition-colors hover:text-ink"
            onclick={problem.onDownloadDesktop}
        >
            <MonitorDown size={17} strokeWidth={2} />
            Get the desktop app
        </button>
    {/if}
</div>
