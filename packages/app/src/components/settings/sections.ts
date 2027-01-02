import { FolderOpen, Info, Palette, Play, Puzzle, Stream, Tv, User } from "../../lib/icons";
import type { SettingsSection, SettingsView } from "../../lib/stores/settings";

export type SectionEntry = {
    id: SettingsSection;
    label: string;
    icon: typeof Puzzle;
};

const ALL_SECTIONS: SectionEntry[] = [
    { id: "account", label: "Account", icon: User },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "playback", label: "Playback", icon: Play },
    { id: "streaming", label: "Streaming", icon: Stream },
    { id: "addons", label: "Addons", icon: Puzzle },
    { id: "live", label: "Live TV", icon: Tv },
    { id: "library", label: "Local files", icon: FolderOpen },
    { id: "about", label: "About", icon: Info },
];

export const SECTIONS = ALL_SECTIONS.filter((section) => section.id !== "library" || window.electronAPI?.localLibrary);

export const sectionFor = (view: SettingsView | null) => SECTIONS.find((section) => section.id === view?.section) ?? SECTIONS[0];
