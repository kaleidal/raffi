<script lang="ts">
    import Dialog from "../../../components/common/dialog/Dialog.svelte";
    import { STREAM_SORT_OPTIONS } from "../../../components/meta/modals/streams/streamFilters";
    import type { StreamPicker } from "../../../components/meta/modals/streams/streamPicker.svelte";
    import TvChoice from "../../../components/tv/controls/TvChoice.svelte";

    let {
        picker,
        choosesAddon,
        selectedAddon = $bindable(),
        onClose,
    }: { picker: StreamPicker; choosesAddon: boolean; selectedAddon: string; onClose: () => void } = $props();

    const addonOptions = $derived(picker.addons.map((addon) => ({ label: addon.manifest.name, value: addon.transport_url })));
</script>

<Dialog title="Filters" {onClose} class="max-w-[620px]">
    <div class="-mx-3 flex flex-col gap-1">
        {#if choosesAddon}
            <TvChoice label="Addon" options={addonOptions} value={selectedAddon} onChange={(value) => (selectedAddon = value)} />
        {/if}
        <TvChoice
            label="Sort by"
            options={STREAM_SORT_OPTIONS}
            value={picker.filters.sortOption}
            onChange={(value) => picker.set("sortOption", value)}
        />
        {#each picker.groups as group (group.key)}
            <TvChoice label={group.label} options={group.options} value={group.value} onChange={(value) => picker.set(group.key, value)} />
        {/each}
        {#if picker.activeCount > 0}
            <button
                data-own-focus
                class="h-14 rounded-full px-6 text-left text-lg font-medium focus:bg-accent focus:text-on-accent"
                onclick={() => picker.clear()}
            >
                Clear filters
            </button>
        {/if}
    </div>
</Dialog>
