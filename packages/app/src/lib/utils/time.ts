export function formatTime(t: number) {
    if (!isFinite(t) || t < 0) return "0:00";
    const hours = Math.floor(t / 3600);
    const minutes = Math.floor((t % 3600) / 60);
    const seconds = Math.floor(t % 60)
        .toString()
        .padStart(2, "0");

    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds}`;
    }
    return `${minutes}:${seconds}`;
}

/** "31 min left", or "1h 20m left" once it's over an hour. */
export function timeLeft(seconds: number) {
    const total = Math.max(1, Math.round(seconds / 60));
    if (total < 60) return `${total} min left`;
    return total % 60 ? `${Math.floor(total / 60)}h ${total % 60}m left` : `${total / 60}h left`;
}

/** The minutes in "152 min", or null for anything else. */
export const runtimeMinutes = (runtime: string | null | undefined) => Number(runtime?.match(/^(\d+) ?min$/)?.[1]) || null;

/** "152 min" reads better as "2h 32m" from the couch. */
export function readableRuntime(runtime: string | null | undefined) {
    const minutes = runtimeMinutes(runtime);
    if (!minutes || minutes < 60) return runtime;
    return minutes % 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes / 60}h`;
}
