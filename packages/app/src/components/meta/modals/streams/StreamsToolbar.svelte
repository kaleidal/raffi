<script lang="ts">
    import { SlidersHorizontal, X } from "@lucide/svelte";
    import CustomSelect from "../../../common/controls/CustomSelect.svelte";
    import FilterSelect from "./FilterSelect.svelte";
    import ChipRail from "../../../common/ChipRail.svelte";
    import { STREAM_SORT_OPTIONS } from "./streamFilters";
    import type { StreamPicker } from "./streamPicker.svelte";

    let {
        picker,
        totalCount,
        expanded,
        onToggleExpanded,
    }: {
        picker: StreamPicker;
        totalCount: number;
        /** Shows the filters beyond resolution. */
        expanded: boolean;
        onToggleExpanded: () => void;
    } = $props();

    const count = $derived(picker.shown.length);
</script>

<div class="flex shrink-0 flex-col gap-3">
    <div class="flex items-center gap-3">
        <div class="min-w-0 flex-1">
            {#if picker.resolutions.length > 2}
                <ChipRail>
                    {#each picker.resolutions as option (option.value)}
                        <button
                            class="shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors {picker.filters.resolutionFilter === option.value
                                ? 'bg-accent text-on-accent'
                                : 'bg-ink/8 text-ink/75 hover:bg-ink/14 hover:text-ink'}"
                            onclick={() => picker.set("resolutionFilter", option.value)}
                        >
                            {option.label}
                        </button>
                    {/each}
                </ChipRail>
            {:else}
                <p class="text-sm text-ink/55">
                    {count} {count === 1 ? "source" : "sources"}{picker.activeCount > 0 && count !== totalCount ? ` of ${totalCount}` : ""}
                </p>
            {/if}
        </div>

        <div class="w-[clamp(140px,11vw,170px)] shrink-0">
            <CustomSelect
                value={picker.filters.sortOption}
                options={STREAM_SORT_OPTIONS}
                align="right"
                buttonClass="rounded-full bg-ink/8 px-4 py-2 text-sm text-ink/80 hover:bg-ink/12"
                menuClass="w-[200px]"
                onChange={(value) => picker.set("sortOption", value)}
            />
        </div>

        {#if picker.groups.length > 0}
            <button
                type="button"
                class="flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors {expanded
                    ? 'bg-accent text-on-accent'
                    : 'bg-ink/8 text-ink/80 hover:bg-ink/12'}"
                aria-expanded={expanded}
                onclick={onToggleExpanded}
            >
                <SlidersHorizontal size={15} strokeWidth={2} />
                {picker.activeCount > 0 ? `Filters · ${picker.activeCount}` : "Filters"}
            </button>
        {/if}
    </div>

    {#if expanded && picker.groups.length > 0}
        <div class="grid gap-3 rounded-3xl bg-ink/5 p-4 sm:grid-cols-2">
            {#each picker.groups as group (group.key)}
                <FilterSelect label={group.label}>
                    <CustomSelect
                        value={group.value}
                        options={group.options}
                        buttonClass="w-full rounded-full bg-ink/8 px-3 py-2 text-sm text-ink hover:bg-ink/12"
                        onChange={(value) => picker.set(group.key, value)}
                    />
                </FilterSelect>
            {/each}
            {#if picker.activeCount > 0}
                <button
                    type="button"
                    class="flex items-center gap-1.5 self-end justify-self-start rounded-full px-3 py-2 text-sm text-ink/55 transition-colors hover:bg-ink/8 hover:text-ink"
                    onclick={() => picker.clear()}
                >
                    <X size={14} strokeWidth={2} />
                    Clear filters
                </button>
            {/if}
        </div>
    {/if}
</div>
