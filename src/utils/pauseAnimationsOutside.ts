import { hasValue } from "@block52/ui-sdk/helpers";

/**
 * Pause every running animation on the page outside `keep`, and return a
 * function that plays them again (ui#1039).
 *
 * The Create table card blurs the lobby behind it. The lobby's aurora
 * background animates on every frame, so the browser re-blurs the whole
 * screen each frame and hovering a pill lags on slower machines. While the
 * card is open nothing behind it needs to move, so it is paused.
 */
/** An animation's effect that has a target element (a CSS animation's or transition's). */
const isTargetedEffect = (effect: AnimationEffect | null): effect is KeyframeEffect => hasValue(effect) && "target" in effect;

export const pauseAnimationsOutside = (doc: Pick<Document, "getAnimations"> | undefined, keep: Node | null): (() => void) => {
    if (typeof doc?.getAnimations !== "function") return () => undefined;
    const paused = doc.getAnimations().filter(a => {
        const target = isTargetedEffect(a.effect) ? a.effect.target : null;
        return a.playState === "running" && !(keep?.contains(target) ?? false);
    });
    paused.forEach(a => a.pause());
    return () => paused.forEach(a => a.play());
};
