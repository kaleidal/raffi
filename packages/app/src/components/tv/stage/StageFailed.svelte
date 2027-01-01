<script lang="ts">
    import Button from "../../common/controls/Button.svelte";

    let { onRetry }: { onRetry: () => void } = $props();
</script>

<div class="flex h-dvh flex-col items-center justify-center gap-6">
    <p class="text-2xl font-semibold">Couldn't load any titles</p>
    <Button variant="primary" data-tv-autofocus onclick={onRetry}>Try again</Button>
</div>
