import { pauseAnimationsOutside } from "./pauseAnimationsOutside";

/** A stand-in for a running CSS animation on `target`. */
const fakeAnimation = (target: Element | null, playState: AnimationPlayState = "running") => {
    const a = { playState, effect: { target }, pause: jest.fn(), play: jest.fn() };
    return a;
};

describe("pauseAnimationsOutside", () => {
    it("pauses running animations outside the kept element and plays them again", () => {
        const card = document.createElement("div");
        const inside = document.createElement("span");
        card.appendChild(inside);
        const aurora = fakeAnimation(document.createElement("div"));
        const slideIn = fakeAnimation(inside);
        const finished = fakeAnimation(document.createElement("div"), "finished");
        const doc = { getAnimations: () => [aurora, slideIn, finished] } as unknown as Pick<Document, "getAnimations">;

        const resume = pauseAnimationsOutside(doc, card);
        expect(aurora.pause).toHaveBeenCalledTimes(1);
        expect(slideIn.pause).not.toHaveBeenCalled();
        expect(finished.pause).not.toHaveBeenCalled();

        resume();
        expect(aurora.play).toHaveBeenCalledTimes(1);
        expect(slideIn.play).not.toHaveBeenCalled();
        expect(finished.play).not.toHaveBeenCalled();
    });

    it("pauses everything running when there is nothing to keep, including effects with no target", () => {
        const a = fakeAnimation(document.createElement("div"));
        const noTarget = { playState: "running", effect: null, pause: jest.fn(), play: jest.fn() };
        const doc = { getAnimations: () => [a, noTarget] } as unknown as Pick<Document, "getAnimations">;
        pauseAnimationsOutside(doc, null);
        expect(a.pause).toHaveBeenCalled();
        expect(noTarget.pause).toHaveBeenCalled();
    });

    it("does nothing where the browser has no animations API", () => {
        expect(() => pauseAnimationsOutside({} as Pick<Document, "getAnimations">, null)()).not.toThrow();
        expect(() => pauseAnimationsOutside(undefined, null)()).not.toThrow();
    });
});
