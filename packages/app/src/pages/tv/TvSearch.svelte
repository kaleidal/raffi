<script module lang="ts">
    /** The result a title page was opened from, which Back returns to. */
    let opened: string | null = null;
</script>

<script lang="ts">
    import { onMount } from "svelte";
    import LinkResult from "../../components/home/header/LinkResult.svelte";
    import PosterImage from "../../components/home/sections/PosterImage.svelte";
    import Skeleton from "../../components/common/loading/Skeleton.svelte";
    import SearchKeyboard from "../../components/tv/search/SearchKeyboard.svelte";
    import { listenForSpeech } from "../../lib/android/voice";
    import { getPopularTitles } from "../../lib/library/library";
    import { sanitizeCatalogTitles } from "../../lib/library/catalogQuality";
    import { rankResults } from "../../lib/library/titleSearch";
    import { router } from "../../lib/stores/router";
    import { parsePlayableLink } from "../../lib/streams/playableLink";
    import { tvSearch } from "../../lib/tv/search.svelte";

    type Found = { imdbId: string; type: string; name: string; poster: string | null; year: string | null };

    const SUGGESTIONS = 20;

    const returnTo = opened;
    opened = null;

    let suggestions = $state.raw<Found[]>([]);

    const link = $derived(parsePlayableLink(tvSearch.query));
    const typed = $derived(tvSearch.query.trim());
    const found = $derived<Found[]>(typed ? rankResults(tvSearch.results, typed) : suggestions);

    onMount(async () => {
        const popular = (await Promise.all([getPopularTitles("movie"), getPopularTitles("series")])).flat();
        suggestions = sanitizeCatalogTitles(popular)
            .sort((a, b) => (b.popularities.moviedb || 0) - (a.popularities.moviedb || 0))
            .slice(0, SUGGESTIONS)
            .map((title) => ({
                imdbId: title.imdb_id,
                type: title.type,
                name: title.name,
                poster: title.poster ?? null,
                year: title.year ?? null,
            }));
    });

    function open({ imdbId, type, name }: Found) {
        opened = imdbId;
        router.navigate("meta", { imdbId, type, name });
    }

    async function searchByVoice() {
        const spoken = await listenForSpeech();
        if (spoken) tvSearch.search(spoken);
    }
</script>

<div class="flex h-dvh gap-18 bg-canvas pl-[116px]">
    <div class="w-[336px] shrink-0 pt-14">
        <input
            data-title-search
            type="text"
            placeholder="Search"
            aria-label="Search"
            spellcheck="false"
            class="mb-5 h-15 w-full rounded-2xl bg-transparent px-1 text-[32px] font-semibold text-ink placeholder:text-ink/40"
            value={tvSearch.query}
            oninput={(event) => tvSearch.search(event.currentTarget.value)}
        />
        <SearchKeyboard
            autofocus={!returnTo}
            onKey={(key) => tvSearch.search(tvSearch.query + key)}
            onDelete={() => tvSearch.search(tvSearch.query.slice(0, -1))}
            onVoice={searchByVoice}
        />
    </div>

    <div class="no-scrollbar min-w-0 flex-1 overflow-y-auto py-16 pr-16">
        {#if link}
            <LinkResult {link} />
        {:else if typed && !tvSearch.loading && found.length === 0}
            <p class="text-xl text-ink/55">Nothing found</p>
        {:else}
            <div class="grid grid-cols-5 gap-x-4.5 gap-y-6">
                {#if typed && tvSearch.loading}
                    {#each Array(10) as _, index (index)}
                        <div class="aspect-2/3"><Skeleton width="100%" height="100%" borderRadius="12px" /></div>
                    {/each}
                {:else}
                    {#each found as title (`${title.type}:${title.imdbId}`)}
                        <button
                            class="aspect-2/3 rounded-xl"
                            aria-label={title.name}
                            data-tv-autofocus={title.imdbId === returnTo || undefined}
                            onclick={() => open(title)}
                        >
                            <PosterImage src={title.poster} title={title.name} alt="" />
                        </button>
                    {/each}
                {/if}
            </div>
        {/if}
    </div>
</div>
