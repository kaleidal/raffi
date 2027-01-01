<script lang="ts">
    import type { HTMLInputAttributes } from "svelte/elements";
    import { isTvPlatform } from "../../../lib/shell/platform";

    let { value = $bindable(""), ...rest }: Pick<HTMLInputAttributes, "autocomplete" | "class" | "disabled"> & { value?: string } = $props();

    /** Voice typing can write an address the way it was said, like "name at mail dot com". */
    const fromSpeech = (text: string) =>
        text
            .trim()
            .replace(/\s+at\s+/i, "@")
            .replace(/\s+dot\s+/gi, ".")
            .replace(/\s+/g, "");
</script>

<!-- The TV keyboard turns voice typing off in email fields, so there it's a plain text field. -->
<input
    type={isTvPlatform ? "text" : "email"}
    bind:value
    placeholder="you@example.com"
    autocapitalize="none"
    spellcheck="false"
    onchange={() => (value = fromSpeech(value))}
    {...rest}
/>
