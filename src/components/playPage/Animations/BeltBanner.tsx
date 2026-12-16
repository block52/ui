import React, { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useDealerPosition } from "../../../hooks/game/useDealerPosition";
import type { BannerParts } from "../../../utils/winnerBanner";
import { itemCentre, measureTable } from "../../../utils/measureTable";
import { BELT_MAX_HOLD_MS, BELT_MOVE_MS, beltLayout, beltNeedsShortPill, beltRideOutDelay, beltStops, dealerButtonMoved, slideBelt } from "../../../utils/winnerBelt";
import { hasValue } from "@block52/ui-sdk/helpers";
import { NftAvatarImage } from "../../profile/NftAvatarImage";
import flagshipWordmark from "../../../assets/flagship/wordmark.png";
import "./WinnerBanner.css";

interface BeltBannerProps {
    text: string;
    /** The pill's parts for a single winner; null shows the one-line text (split and side pots). */
    parts: BannerParts | null;
    avatarUrl: string | null;
    /** Called once the pill has ridden out. */
    onDone: () => void;
}

/** The wordmark's look comes from the same CSS rule as the felt's (flagship.css); only its mask image is set here. */
const WORDMARK_MASK = { WebkitMaskImage: `url(${flagshipWordmark})`, maskImage: `url(${flagshipWordmark})` };

/**
 * The Flagship winner belt (Dan, 12-08): a soft-edged window over the felt's Block52
 * logo, holding a strip of [wordmark][win][wordmark]. The wordmark rides off left, the
 * win rides in from the right and holds until the next hand's dealer button lands
 * (plus a beat), then rides off as the wordmark comes back round. On the upright
 * phone the "52" mark stays and the pill rides alone in a lane just above it.
 *
 * Measured once on mount (measureTable), laid out by the pure beltLayout, animated on
 * the compositor (slideBelt). Mounted with key={text}, so a new pot starts a new belt.
 */
const BeltBanner: React.FC<BeltBannerProps> = ({ text, parts, avatarUrl, onDone }) => {
    const { dealerSeat } = useDealerPosition();
    const windowRef = useRef<HTMLDivElement>(null);
    const stripRef = useRef<HTMLDivElement>(null);
    const firstRef = useRef<HTMLSpanElement>(null);
    const pillRef = useRef<HTMLDivElement>(null);
    const secondRef = useRef<HTMLSpanElement>(null);
    const handRef = useRef<HTMLSpanElement>(null);
    const onDoneRef = useRef(onDone);
    onDoneRef.current = onDone;
    // The dealer seat when the pill rode in, when it rode in, and how to send it out.
    const dealerAtStart = useRef(dealerSeat);
    const ride = useRef<{ startedAt: number; rideOut: () => void } | null>(null);
    const rideOutTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useLayoutEffect(() => {
        const win = windowRef.current;
        const strip = stripRef.current;
        const first = firstRef.current;
        const pill = pillRef.current;
        const second = secondRef.current;
        const table = measureTable(document);
        if (!table || !win || !strip || !first || !pill || !second || typeof strip.animate !== "function") return;
        const pillSize = () => ({ width: pill.offsetWidth, height: pill.offsetHeight });
        // Too tight to read with the hand name (a small phone): drop it, keep who won what.
        if (handRef.current && beltNeedsShortPill(table.logoKind, table, pillSize())) handRef.current.style.display = "none";
        const layout = beltLayout(table.logoKind, table, pillSize());
        win.style.left = `${layout.left}px`;
        win.style.top = `${layout.top}px`;
        win.style.width = `${layout.width}px`;
        win.style.height = `${layout.height}px`;
        win.style.setProperty("--belt-edge", `${layout.edge}px`);
        pill.style.scale = String(layout.scale);
        strip.style.gap = `${layout.gap}px`;
        // The wordmark rides the belt; on the phone the mark stays put, so its stand-ins take no room.
        const onWordmark = table.logoKind === "wordmark";
        for (const standIn of [first, second]) {
            standIn.style.width = onWordmark ? `${table.logo.right - table.logo.left}px` : "0px";
            standIn.style.height = onWordmark ? `${table.logo.bottom - table.logo.top}px` : "0px";
        }
        const [x0, x1, x2] = beltStops(layout.width, [itemCentre(first), itemCentre(pill), itemCentre(second)]);
        // The real wordmark steps aside while its stand-in rides the belt.
        if (onWordmark) table.logoElement.style.visibility = "hidden";

        const animations = [slideBelt(strip, x0, x1)];
        let out = false;
        const rideOut = () => {
            if (out) return;
            out = true;
            const leave = slideBelt(strip, x1, x2);
            leave.onfinish = () => onDoneRef.current();
            animations.push(leave);
        };
        // No new hand (the last hand, a replay): ride out anyway.
        const backstop = setTimeout(rideOut, BELT_MOVE_MS + BELT_MAX_HOLD_MS);
        ride.current = { startedAt: performance.now(), rideOut };
        return () => {
            clearTimeout(backstop);
            clearTimeout(rideOutTimer.current);
            animations.forEach(a => a.cancel());
            table.logoElement.style.visibility = "";
            ride.current = null;
        };
    }, []);

    // Hold until the next hand's dealer button lands, then a beat more (Dan, 12-08).
    useEffect(() => {
        const current = ride.current;
        if (!current || hasValue(rideOutTimer.current) || !dealerButtonMoved(dealerAtStart.current, dealerSeat)) return;
        rideOutTimer.current = setTimeout(current.rideOut, beltRideOutDelay(performance.now() - current.startedAt));
    }, [dealerSeat]);

    return createPortal(
        <div ref={windowRef} className="b52-winner-belt" role="status" aria-live="polite">
            <div ref={stripRef} className="b52-winner-belt__strip">
                <span ref={firstRef} className="b52-winner-belt__wordmark" style={WORDMARK_MASK} aria-hidden="true" />
                <div ref={pillRef} className="b52-winner-belt__pill">
                    {avatarUrl ? (
                        <NftAvatarImage
                            src={avatarUrl}
                            alt="Winner avatar"
                            imgClassName="b52-winner-belt__avatar"
                            chipClassName="b52-winner-belt__avatar"
                            fallbackClassName="b52-winner-belt__avatar"
                        />
                    ) : (
                        <span className="b52-winner-belt__avatar b52-winner-belt__orb" aria-hidden="true" />
                    )}
                    {parts ? (
                        <>
                            <span className="b52-winner-belt__who">{parts.who}</span>
                            <span className="b52-winner-belt__amount">{parts.amount}</span>
                            {parts.hand && (
                                <span ref={handRef} className="b52-winner-belt__hand">
                                    {parts.hand}
                                </span>
                            )}
                        </>
                    ) : (
                        <span className="b52-winner-belt__text">{text}</span>
                    )}
                </div>
                <span ref={secondRef} className="b52-winner-belt__wordmark" style={WORDMARK_MASK} aria-hidden="true" />
            </div>
        </div>,
        document.body
    );
};

export default BeltBanner;
