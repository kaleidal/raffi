<script lang="ts">
    import StreamsPopup from "../../../components/meta/modals/StreamsPopup.svelte";
    import TorrentWarningModal from "../../../components/meta/modals/TorrentWarningModal.svelte";
    import { isTvPlatform } from "../../../lib/shell/platform";
    import {
        addons,
        loadingStreams,
        metaData,
        progressMap,
        selectedAddon,
        selectedEpisode,
        showTorrentWarning,
        streams,
        streamsPopupVisible,
    } from "../metaState";
    import * as StreamLogic from "../streamLogic";
    import TvSources from "../tv/TvSources.svelte";

    const Sources = isTvPlatform ? TvSources : StreamsPopup;
</script>

{#if $metaData}
    <Sources
        visible={$streamsPopupVisible}
        addons={$addons}
        bind:selectedAddon={$selectedAddon}
        loadingStreams={$loadingStreams}
        streams={$streams}
        metaData={$metaData}
        selectedEpisode={$selectedEpisode}
        progressMap={$progressMap}
        onClose={StreamLogic.closeStreamsPopup}
        onStreamClick={(stream) => StreamLogic.onStreamClick(stream, $progressMap)}
    />
{/if}

{#if $showTorrentWarning}
    <TorrentWarningModal
        onConfirm={() => StreamLogic.handleTorrentWarningConfirm($progressMap)}
        onCancel={StreamLogic.handleTorrentWarningCancel}
    />
{/if}
