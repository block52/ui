/**
 * A random id this browser keeps, sent to a Circle when the player joins it or sits at its table, so a Circle that allows
 * one account per device can notice a second wallet from the same browser (block52-club, membership.oneAccountPerDevice).
 *
 * It isn't a fingerprint: nothing about the device is read. Clearing the browser's storage, or another browser, gives a new
 * one. The Circle service keeps only a keyed hash of it, per Circle.
 */

const KEY = "b52.deviceId";

const makeId = (): string => {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    return btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
};

/** This browser's id, made the first time; undefined if storage is blocked (then nothing is sent). */
export function deviceId(storage: Pick<Storage, "getItem" | "setItem"> | null = typeof localStorage === "undefined" ? null : localStorage): string | undefined {
    try {
        if (!storage) return undefined;
        const kept = storage.getItem(KEY);
        if (kept && /^[A-Za-z0-9_-]{16,64}$/.test(kept)) return kept;
        const id = makeId();
        storage.setItem(KEY, id);
        return id;
    } catch {
        return undefined;
    }
}
