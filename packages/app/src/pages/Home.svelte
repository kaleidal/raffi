<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { fade } from "svelte/transition";
    import type { PopularTitleMeta } from "../lib/library/types/popular_types";

    import Hero from "../components/home/Hero.svelte";
    import SearchBar from "../components/home/SearchBar.svelte";
    import ContinueWatching from "../components/home/sections/ContinueWatching.svelte";
    import TitleRow from "../components/home/sections/TitleRow.svelte";
    import { HomeFeed } from "../lib/home/homeFeed.svelte";
    import { pickSpotlight } from "../lib/home/featured";
    import { homeAmbient, setRestingAmbient } from "../lib/home/ambient";
    import { BROWSE_SECTION_ID, browseSelection } from "../lib/home/browse";
    import BrowseSection from "../components/home/sections/BrowseSection.svelte";
    import TitleMenuHost from "../components/home/TitleMenuHost.svelte";
    import AmbientBackdrop from "../components/common/ambient/AmbientBackdrop.svelte";
    import FeatureStrip from "../components/common/FeatureStrip.svelte";
    import { router } from "../lib/stores/router";
    import { getPrimaryTrailerId } from "../lib/home/trailers";
    import { isAndroidPlatform } from "../lib/shell/platform";
    import PageLoading from "../components/common/loading/PageLoading.svelte";
    import TitleRowSkeleton from "../components/home/sections/TitleRowSkeleton.svelte";

    const feed = new HomeFeed();
    let spotlight = $state.raw<PopularTitleMeta | null>(null);

    $effect.pre(() => setRestingAmbient(feed.featured?.background));

    $effect.pre(() => {
        const pools = [feed.recommendations, ...feed.addonSections.map((section) => section.titles), feed.popular];
        const excludeId = feed.featured?.imdb_id;
        spotlight = pickSpotlight(pools, excludeId, untrack(() => spotlight));
    });

    function seeAllPopular() {
        browseSelection.update((selection) => ({ ...selection, genre: null }));
        document.getElementById(BROWSE_SECTION_ID)?.scrollIntoView({ behavior: "smooth" });
    }

    const pickAnotherFeatured = () => feed.pickFeatured();

    onMount(() => feed.start());
</script>

<div class="bg-canvas h-fit min-h-screen flex flex-col pb-[clamp(64px,7vw,100px)]">
    <AmbientBackdrop src={$homeAmbient.image} live={$homeAmbient.live} fill hero />
    <TitleMenuHost />

    {#if feed.ready}
        <div class="relative" in:fade={{ duration: 300 }}>
            <Hero showcasedTitle={feed.featured} onLogoError={pickAnotherFeatured} />

            <SearchBar
                onLogoClick={pickAnotherFeatured}
            />

            <div
                class="w-full z-10 h-fit flex flex-col gap-[clamp(56px,7vw,100px)] px-[clamp(24px,5.2vw,100px)] pb-[clamp(56px,7vw,100px)] pt-[clamp(28px,3vw,50px)]"
            >
                <ContinueWatching continueWatchingMeta={feed.watching} />
                {#if feed.popular.length > 0}
                    <TitleRow title="Popular" titles={feed.popular} onSeeAll={seeAllPopular} />
                {/if}

                {#if spotlight}
                    {@const pick = spotlight}
                    <FeatureStrip
                        item={{
                            key: pick.imdb_id,
                            name: pick.name,
                            logo: pick.logo,
                            background: pick.background,
                            description: pick.description,
                            details: [pick.year ?? pick.releaseInfo, pick.runtime, pick.imdbRating ? `${pick.imdbRating} IMDb` : ""]
                                .filter(Boolean)
                                .join(" · "),
                            trailerId: isAndroidPlatform ? undefined : (getPrimaryTrailerId(pick) ?? undefined),
                        }}
                        onDetails={() => router.navigate("meta", { imdbId: pick.imdb_id, type: pick.type })}
                    />
                {/if}

                {#if feed.recommendations.length > 0}
                    <TitleRow title="Recommended for you" titles={feed.recommendations} />
                {/if}

                {#each feed.addonSections as section (section.id)}
                    <TitleRow title={section.title} titles={section.titles} />
                {/each}

                {#if feed.addonSectionsLoading}
                    {#each Array(2) as _}
                        <TitleRowSkeleton />
                    {/each}
                {/if}

                <BrowseSection />
            </div>
        </div>
    {:else}
        <PageLoading />
    {/if}
</div>
