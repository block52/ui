import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { winnerBannerRollDistance, winnerBannerTop } from "../../../utils/winnerBanner";
import { prefersReducedMotion } from "../../../utils/motion";
import { NftAvatarImage } from "../../profile/NftAvatarImage";
import "./WinnerBanner.css";

/** How long the roll takes, end to end (ms). */
export const ROLL_MS = 15000;

interface RollBannerProps {
    text: string;
    avatarUrl: string | null;
}

/**
 * The winner banner everywhere the belt isn't (other looks, reduced motion): a pill
 * that rolls right to left across the middle of the screen just under the table's
 * info bar, in and out through invisible edges. Unchanged from main.
 * Mounted with key={text}, so a new pot restarts the roll.
 */
const RollBanner: React.FC<RollBannerProps> = ({ text, avatarUrl }) => {
    // Measured when the banner starts, so it clears the header at any window size.
    const [top] = useState(() => winnerBannerTop(document.querySelector(".sub-header")?.getBoundingClientRect().bottom ?? null));
    const trackRef = useRef<HTMLDivElement>(null);
    const pillRef = useRef<HTMLDivElement>(null);

    // The roll, in plain pixels measured once, via the Web Animations API: a pixel
    // translate runs on the compositor, so it stays smooth while the table
    // re-renders. (Reduced motion keeps the CSS fade instead.)
    useLayoutEffect(() => {
        const track = trackRef.current;
        const pill = pillRef.current;
        if (!track || !pill || typeof pill.animate !== "function" || prefersReducedMotion()) return;
        const distance = winnerBannerRollDistance(track.clientWidth, pill.offsetWidth);
        // The tiny rotation stops Chrome snapping the layer to whole pixels (which
        // it does to keep text crisp): at this speed the pill moves ~1px a
        // frame, and snapping turns that into a visible judder.
        const roll = pill.animate([{ transform: "translate3d(0, 0, 0) rotate(0.01deg)" }, { transform: `translate3d(${-distance}px, 0, 0) rotate(0.01deg)` }], {
            duration: ROLL_MS,
            easing: "linear",
            fill: "forwards"
        });
        return () => roll.cancel();
    }, []);

    // Portal to <body>: the banner rolls across the screen, so it must not be
    // positioned (or scaled) by the table stage it's mounted from. The track is the
    // visible window; the pill slides out of its right edge and into its left.
    return createPortal(
        <div ref={trackRef} className="b52-winner-banner-track" style={{ top }} role="status" aria-live="polite">
            <div ref={pillRef} className="b52-winner-banner">
                {avatarUrl && (
                    <NftAvatarImage
                        src={avatarUrl}
                        alt="Winner avatar"
                        imgClassName="b52-winner-banner__avatar"
                        chipClassName="b52-winner-banner__avatar"
                        fallbackClassName="b52-winner-banner__avatar"
                    />
                )}
                <span className="b52-winner-banner__trophy" aria-hidden="true">
                    🏆
                </span>
                <span className="b52-winner-banner__text">{text}</span>
            </div>
        </div>,
        document.body
    );
};

export default RollBanner;
