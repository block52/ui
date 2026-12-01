import { deviceId } from "./deviceId";

const memory = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe("deviceId", () => {
    it("makes a random url-safe id once and keeps it", () => {
        const s = memory();
        const a = deviceId(s);
        expect(a).toMatch(/^[A-Za-z0-9_-]{24}$/);
        expect(deviceId(s)).toBe(a);
    });

    it("differs between browsers", () => {
        expect(deviceId(memory())).not.toBe(deviceId(memory()));
    });

    it("replaces a damaged value", () => {
        const s = memory();
        s.setItem("b52.deviceId", "x");
        expect(deviceId(s)).toMatch(/^[A-Za-z0-9_-]{24}$/);
    });

    it("sends nothing when storage is blocked", () => {
        expect(
            deviceId({
                getItem: () => {
                    throw new Error("blocked");
                },
                setItem: () => undefined
            })
        ).toBeUndefined();
        expect(deviceId(null)).toBeUndefined();
    });
});
