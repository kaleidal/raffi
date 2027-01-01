/** What a catalog in an addon's manifest can be asked for, like a genre or a search. */
type ExtraProp = { name: string; isRequired: boolean; options: string[] };

export type ManifestCatalog = {
    id?: string;
    type?: string;
    name?: string;
    extra?: { name?: string; isRequired?: boolean; options?: string[] }[];
    extraRequired?: string[];
    extraSupported?: string[];
};

/** Reads both ways a manifest can list its extras. */
export function catalogExtras(catalog: ManifestCatalog): ExtraProp[] {
    const listed = Array.isArray(catalog.extra)
        ? catalog.extra
        : (Array.isArray(catalog.extraSupported) ? catalog.extraSupported : []).map((name) => ({
              name,
              isRequired: Array.isArray(catalog.extraRequired) && catalog.extraRequired.includes(name),
              options: [],
          }));
    return listed
        .map((extra) => ({
            name: String(extra?.name ?? "").trim(),
            isRequired: Boolean(extra?.isRequired),
            options: Array.isArray(extra?.options) ? extra.options : [],
        }))
        .filter((extra) => extra.name);
}

/** Fills in what has to be sent along, or returns null when something required has no value to start with. */
export function requiredExtras(extras: ExtraProp[]): Record<string, string> | null {
    const filled: Record<string, string> = {};
    for (const { name, isRequired, options } of extras) {
        if (!isRequired) continue;
        const value = String(options[0] ?? "").trim() || (name === "skip" ? "0" : "");
        if (!value) return null;
        filled[name] = value;
    }
    return filled;
}

/** In a fixed order, so the same request always has the same address. */
export const sortedExtras = (extra: Record<string, string>) =>
    Object.entries(extra).sort(([a], [b]) => a.localeCompare(b));

export const extrasPath = (extra: Record<string, string>) =>
    sortedExtras(extra)
        .filter(([key, value]) => key.trim() && String(value).trim())
        .map(([key, value]) => `/${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
        .join("");
