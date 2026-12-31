<script lang="ts">
    import { onDestroy } from "svelte";
    import { Cast } from "@lucide/svelte";
    import CodeInput from "../common/controls/CodeInput.svelte";
    import Dialog from "../common/dialog/Dialog.svelte";
    import ShapeLoader from "../common/loading/ShapeLoader.svelte";
    import { pairTv, tvs, whenPaired, type RemoteTv } from "../../lib/tvLink/remote/tvs";

    let { onChoose }: { onChoose: (id: string | null) => void } = $props();

    let pairing = $state.raw<{ tv: RemoteTv; attempt: NonNullable<ReturnType<typeof pairTv>> } | null>(null);
    let codeShown = $state(false);
    let code = $state("");
    let checking = $state(false);
    let error = $state("");

    function stopPairing(reason = "") {
        pairing?.attempt.cancel();
        pairing = null;
        codeShown = false;
        checking = false;
        code = "";
        error = reason;
    }

    function choose(tv: RemoteTv) {
        if (tv.paired) return onChoose(tv.id);
        stopPairing();
        const attempt = pairTv(tv.id, {
            onCodeShown: () => (codeShown = true),
            onWrongCode() {
                checking = false;
                code = "";
                error = "That code isn't right.";
            },
            onPaired: () => void whenPaired(tv.id).then(() => onChoose(tv.id)),
            onEnded: () => stopPairing(`Couldn't connect to ${tv.name}.`),
        });
        if (attempt) pairing = { tv, attempt };
    }

    function enterCode() {
        checking = true;
        error = "";
        void pairing?.attempt.enter(code);
    }

    if ($tvs.length === 1) choose($tvs[0]);

    onDestroy(() => stopPairing());
</script>

<Dialog title={pairing ? `Connect to ${pairing.tv.name}` : "Choose a TV"} onClose={() => onChoose(null)} fullscreen class="max-w-md">
    {#if pairing && codeShown}
        <p class="-mt-3 text-ink/60">Enter the code on your TV.</p>
        <CodeInput bind:value={code} disabled={checking} label="Code on the TV" onComplete={enterCode} />
    {:else if pairing}
        <div class="flex justify-center py-6"><ShapeLoader size="44px" /></div>
    {:else}
        <div class="-mx-2 flex flex-col gap-0.5">
            {#each $tvs as tv (tv.id)}
                <button
                    class="flex items-center gap-3 rounded-[16px] px-4 py-3 text-left transition-colors hover:bg-ink/8 focus:bg-ink/8"
                    onclick={() => choose(tv)}
                >
                    <Cast size={20} strokeWidth={2} class="shrink-0 text-ink/70" />
                    <span class="min-w-0 flex-1 truncate font-medium">{tv.name}</span>
                    {#if tv.state.playback}
                        <span class="truncate text-sm text-ink/55">{tv.state.playback.title}</span>
                    {/if}
                </button>
            {:else}
                <p class="px-4 text-ink/60">Open Raffi on your TV.</p>
            {/each}
        </div>
    {/if}

    {#if error}
        <p class="text-sm text-danger">{error}</p>
    {/if}
</Dialog>
