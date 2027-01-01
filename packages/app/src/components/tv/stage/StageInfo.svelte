<script lang="ts">
    import TvPill from "../controls/TvPill.svelte";
    import type { StageButton, StageCard } from "../../../lib/tv/stage/types";

    let {
        item,
        buttons = [],
        selected = 0,
    }: {
        item: StageCard;
        /** Only a featured title has these. */
        buttons?: StageButton[];
        selected?: number;
    } = $props();

    let logoFailed = $state(false);
</script>

<div class={["info absolute left-[116px] flex flex-col justify-end gap-3.5", { featured: buttons.length > 0 }]}>
    {#if item.logo && !logoFailed}
        <img
            src={item.logo}
            alt={item.name}
            class="max-h-32 max-w-[400px] self-start object-contain object-left-bottom"
            onerror={() => (logoFailed = true)}
        />
    {:else}
        <h1 class="line-clamp-2 text-[44px] leading-tight font-semibold text-balance">{item.name}</h1>
    {/if}
    <p class="truncate text-[17px] font-medium text-ink/86">{item.facts}</p>
    <p class="line-clamp-2 text-[17px] leading-[1.45] text-pretty text-ink/72">{item.description}</p>

    {#if buttons.length > 0}
        <div class="mt-3 flex gap-3.5">
            {#each buttons as button, index (button.key)}
                <TvPill
                    label={button.label}
                    icon={button.icon}
                    solid
                    primary={index === 0}
                    autofocus={index === selected}
                    onclick={button.run}
                />
            {/each}
        </div>
    {/if}
</div>

<style>
    .info {
        top: 92px;
        width: 520px;
        height: 250px;
        animation: appear 200ms ease both;
    }

    .info.featured {
        top: 110px;
        width: 560px;
        height: 390px;
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }
</style>
