<script lang="ts">
    import { portal } from "../portal";
    import { onDestroy, tick } from "svelte";
    import { ChevronDown } from "@lucide/svelte";
    import TvOptions from "../../tv/controls/TvOptions.svelte";
    import { isTvPlatform } from "../../../lib/shell/platform";

    let {
        value = "",
        options = [],
        placeholder = "Select",
        label,
        buttonClass = "",
        menuClass = "",
        align = "left",
        disabled = false,
        onChange,
    }: {
        value?: string;
        options?: Array<{ label: string; value: string }>;
        placeholder?: string;
        label?: string;
        buttonClass?: string;
        menuClass?: string;
        align?: "left" | "right";
        disabled?: boolean;
        onChange?: (value: string) => void;
    } = $props();

    let open = $state(false);
    let root: HTMLDivElement | null = null;
    let buttonEl: HTMLButtonElement | null = null;
    let menuEl = $state.raw<HTMLDivElement>();
    let menuStyle = $state("");
    let menuReady = $state(false);

    const handlePointerDown = (event: MouseEvent) => {
        if (!root) return;
        if (
            event.target instanceof Node &&
            !root.contains(event.target) &&
            !(menuEl && menuEl.contains(event.target))
        ) {
            open = false;
        }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
            open = false;
        }
    };

    const handleViewportChange = () => {
        if (open) {
            updateMenuPosition();
        }
    };

    if (typeof window !== "undefined") {
        window.addEventListener("mousedown", handlePointerDown);
        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("resize", handleViewportChange);
        window.addEventListener("scroll", handleViewportChange, true);
    }

    onDestroy(() => {
        if (typeof window === "undefined") return;
        window.removeEventListener("mousedown", handlePointerDown);
        window.removeEventListener("keydown", handleKeyDown);
        window.removeEventListener("resize", handleViewportChange);
        window.removeEventListener("scroll", handleViewportChange, true);
    });

    const selectedOption = $derived(options.find((option) => option.value === value) ?? null);

    async function toggleOpen() {
        if (disabled) return;
        open = !open;
        if (isTvPlatform) return;
        if (open) {
            menuReady = false;
            menuStyle = "position: fixed; top: 0; left: 0; visibility: hidden;";
            await tick();
            updateMenuPosition();
        } else {
            menuReady = false;
        }
    }

    function selectOption(nextValue: string) {
        value = nextValue;
        open = false;
        menuReady = false;
        onChange?.(nextValue);
    }

    function updateMenuPosition() {
        if (!buttonEl || !menuEl || typeof window === "undefined") return;

        const buttonRect = buttonEl.getBoundingClientRect();
        const menuWidth = Math.max(menuEl.offsetWidth, buttonRect.width);
        const menuHeight = menuEl.offsetHeight;
        const viewportPadding = 12;
        const gap = 8;

        const spaceBelow = window.innerHeight - buttonRect.bottom - viewportPadding;
        const spaceAbove = buttonRect.top - viewportPadding;
        const shouldOpenUp = spaceBelow < menuHeight && spaceAbove > spaceBelow;

        let top = shouldOpenUp
            ? buttonRect.top - menuHeight - gap
            : buttonRect.bottom + gap;
        top = Math.max(
            viewportPadding,
            Math.min(top, window.innerHeight - menuHeight - viewportPadding),
        );

        let left = align === "right" ? buttonRect.right - menuWidth : buttonRect.left;
        left = Math.max(
            viewportPadding,
            Math.min(left, window.innerWidth - menuWidth - viewportPadding),
        );

        menuStyle = `position: fixed; top: ${top}px; left: ${left}px; min-width: ${menuWidth}px;`;
        menuReady = true;
    }

    $effect(() => {
        if (open) {
            tick().then(updateMenuPosition);
        }
    });
</script>

<div class="relative min-w-0" bind:this={root}>
    <button
        type="button"
        bind:this={buttonEl}
        class={`flex min-w-0 w-full items-center justify-between gap-3 ${buttonClass}`}
        onclick={(event) => {
            event.stopPropagation();
            toggleOpen();
        }}
        disabled={disabled}
        aria-label={label && `${label}: ${selectedOption?.label ?? placeholder}`}
        aria-haspopup="listbox"
        aria-expanded={open}
    >
        <span class="truncate">{selectedOption?.label ?? placeholder}</span>
        <ChevronDown size={16} strokeWidth={2} class={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
    </button>

    {#if open && isTvPlatform}
        <TvOptions
            title={label}
            options={options.map((option) => ({
                label: option.label,
                selected: option.value === value,
                run: () => selectOption(option.value),
            }))}
            onClose={() => (open = false)}
        />
    {:else if open}
        <div
            use:portal
            bind:this={menuEl}
            style={menuStyle}
            class={`z-400 overflow-hidden rounded-2xl bg-surface p-2 shadow-[0_20px_60px_rgba(0,0,0,0.45)] ${menuReady ? 'opacity-100' : 'opacity-0'} ${menuClass}`}
            role="listbox"
        >
            {#each options as option}
                <button
                    type="button"
                    class={`flex w-full items-center rounded-xl px-3 py-2 text-left text-sm transition-colors duration-200 ${value === option.value ? 'bg-accent text-on-accent' : 'text-ink/78 hover:bg-ink/8 hover:text-ink'}`}
                    onclick={(event) => {
                        event.stopPropagation();
                        selectOption(option.value);
                    }}
                    role="option"
                    aria-selected={value === option.value}
                >
                    {option.label}
                </button>
            {/each}
        </div>
    {/if}
</div>
