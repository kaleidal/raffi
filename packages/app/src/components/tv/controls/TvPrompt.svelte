<script lang="ts">
    import { untrack } from "svelte";
    import Button from "../../common/controls/Button.svelte";
    import Dialog from "../../common/dialog/Dialog.svelte";

    let {
        title,
        value = "",
        placeholder,
        action,
        onSubmit,
        onClose,
    }: {
        title: string;
        value?: string;
        placeholder: string;
        action: string;
        onSubmit: (text: string) => void;
        onClose: () => void;
    } = $props();

    let text = $state(untrack(() => value));

    function submit(event: SubmitEvent) {
        event.preventDefault();
        if (!text.trim()) return;
        onSubmit(text.trim());
        onClose();
    }
</script>

<!-- Sits high enough to stay clear of the on-screen keyboard. -->
<Dialog {title} {onClose} class="mb-[40vh] max-w-[560px]">
    <form class="flex gap-3" onsubmit={submit}>
        <input
            data-tv-autofocus
            type="text"
            bind:value={text}
            {placeholder}
            aria-label={title}
            maxlength="64"
            class="h-14 min-w-0 flex-1 rounded-full bg-ink/8 px-6 text-lg outline-none placeholder:text-ink/40"
        />
        <Button variant="primary" class="h-14 px-7 text-lg" disabled={!text.trim()}>{action}</Button>
    </form>
</Dialog>
