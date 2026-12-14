import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useWinnerInfo } from "../../../hooks/game/useWinnerInfo";
import { type BannerHole, feltChord, feltLineBox, holesClipPath, stadiumClipPath } from "../../../utils/feltChord";
import {
    BELT_AFTER_DEALER_MS,
    BELT_MAX_HOLD_MS,
    BELT_MAX_TOTAL_MS,
    BELT_MOVE_MS,
    type BannerLane,
    type BannerParts,
    beltGap,
    beltRoom,
    beltStops,
    dealerButtonMoved,
    winnerBannerFeltLane,
    winnerBannerLane,
    winnerBannerParts,
    winnerBannerRollDistance,
    winnerBannerText,
    winnerBannerTop
} from "../../../utils/winnerBanner";
import { measureBannerLaneInput, measureFeltLaneInput } from "../../../utils/winnerBannerLayout";
import { useProfileAvatar } from "../../../context/profile/ProfileAvatarContext";
import { NftAvatarImage } from "../../profile/NftAvatarImage";
import { hasElements } from "@block52/ui-sdk/helpers";
import "./WinnerBanner.css";

/** How long the last-pot banner takes to roll across, end to end (ms). */
const BANNER_MS = 15000;
/** How far inside the table's oval line the banner's window stops (px). */
const FELT_LINE_GAP_PX = 6;
/** The Flagship wordmark on the felt: when it shows, the banner rides the conveyor belt over it. */
const WORDMARK_SELECTOR = ".fs-logo .fs-wordmark";
/** The upright phone table shows the Block52 mark instead: the belt rides over that. */
const MARK_SELECTOR = ".fs-logo .fs-mark";
/** The "l" in the Block52 wordmark is 27 of the image's 500px: the belt turns half an "l" past the pill or the wordmark (Dan, 12-08). */
const WORDMARK_L_FRACTION = 27 / 500;
/** On the phone's small mark, the belt's soft edges (px), about as wide as the desktop's. */
const MARK_TURN_PX = 7;
/** Below this the pill's text gets too small to read on a phone, so it drops the hand name. */
const MIN_READABLE_SCALE = 0.6;
/** One steady speed for the whole slide, then it stops: no speeding up or creeping in at the end (Dan, 12-08). */
const BELT_EASE = "linear";

/** The felt logo the belt rides over, if it's on screen: the wordmark (landscape) or the mark (phone). */
function visibleWordmark(): HTMLElement | null {
    for (const selector of [WORDMARK_SELECTOR, MARK_SELECTOR]) {
        const el = document.querySelector<HTMLElement>(selector);
        if (!el) continue;
        const box = el.getBoundingClientRect();
        if (box.width > 0 && box.height > 0) return el;
    }
    return null;
}

/** Copy the logo's look onto a stand-in that rides the belt. */
function dressAsWordmark(mark: HTMLElement, source: HTMLElement): void {
    const cs = getComputedStyle(source);
    const box = source.getBoundingClientRect();
    mark.style.width = `${box.width}px`;
    mark.style.height = `${box.height}px`;
    mark.style.opacity = cs.opacity;
    mark.style.filter = cs.filter;
    if (source instanceof HTMLImageElement) {
        // The phone's mark is a picture: show it as one.
        mark.style.backgroundImage = `url("${source.currentSrc || source.src}")`;
        mark.style.backgroundSize = "contain";
        mark.style.backgroundRepeat = "no-repeat";
        mark.style.backgroundPosition = "center";
        return;
    }
    const mask = cs.getPropertyValue("mask-image") || cs.getPropertyValue("-webkit-mask-image");
    mark.style.backgroundImage = cs.backgroundImage;
    mark.style.setProperty("mask-image", mask);
    mark.style.setProperty("-webkit-mask-image", mask);
}

/**
 * Last-pot winner banner (ui#848): a brief, non-intrusive readout of who won the
 * last pot and how much. After a pot is awarded it rolls right-to-left across the
 * middle of the screen above the table, in and out through invisible edges — a
 * calmer alternative to the gold celebration (ui#847) that still tells you who won. Handles split pots.
 *
 * On the landscape Flagship table it rides a conveyor belt over the felt's Block52
 * wordmark instead (Dan, 12-08): the wordmark slides off to the left, the win slides
 * in from the right and stops in the middle until the next hand's dealer button has
 * landed, plus a second, then slides off left as
 * the wordmark comes back round from the right. Nothing on the table is covered.
 */
const WinnerBanner: React.FC = () => {
    const { winnerInfo } = useWinnerInfo();
    const { getAvatarForAddress } = useProfileAvatar();
    const [text, setText] = useState<string | null>(null);
    // The belt pill's parts (single winner, single pot); null shows the text line.
    const [parts, setParts] = useState<BannerParts | null>(null);
    // True when the wordmark is on screen: the banner rides the belt over it.
    const [belt, setBelt] = useState(false);
    // The sole winner's address, for their avatar/NFT; null for a split pot.
    const [winnerAddress, setWinnerAddress] = useState<string | null>(null);
    // Measured when a banner starts, so it clears the header at any window size.
    const [top, setTop] = useState<number>(() => winnerBannerTop(null));
    // On the Flagship table: the clear strip between the top bar and the top seat, so it never crosses anyone's cards.
    const [lane, setLane] = useState<BannerLane | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    // The result on show: the table re-sends it while the hand ends, which mustn't restart the clock.
    const shown = useRef<string | null>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const pillRef = useRef<HTMLDivElement>(null);
    const windowRef = useRef<HTMLDivElement>(null);
    const beltRef = useRef<HTMLDivElement>(null);
    const stripRef = useRef<HTMLDivElement>(null);

    // Stop the clock when the table closes.
    useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
    }, []);

    useEffect(() => {
        const next = winnerBannerText(winnerInfo);
        if (!next) {
            shown.current = null; // no winners this frame — leave the current banner to time out
            return;
        }
        if (next === shown.current) return; // the same result again: let it finish
        shown.current = next;
        setText(next);
        setParts(winnerBannerParts(winnerInfo));
        const onBelt = !!visibleWordmark() && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        setBelt(onBelt);
        setTop(winnerBannerTop(document.querySelector(".sub-header")?.getBoundingClientRect().bottom ?? null));
        // First choice: across the felt, between the top player's spot and the pot.
        const feltInput = measureFeltLaneInput(document);
        const feltLane = feltInput ? winnerBannerFeltLane(feltInput) : null;
        const laneInput = feltLane ? null : measureBannerLaneInput(document);
        setLane(feltLane ?? (laneInput ? winnerBannerLane(laneInput) : null));
        setWinnerAddress(hasElements(winnerInfo) && winnerInfo.length === 1 ? winnerInfo[0].address : null);
        if (timer.current) clearTimeout(timer.current);
        // On the belt the ride out clears it; this is only a backstop.
        timer.current = setTimeout(() => setText(null), onBelt ? BELT_MAX_TOTAL_MS + 500 : BANNER_MS);
    }, [winnerInfo]);

    // The conveyor belt: a soft-edged window over the wordmark, and a strip inside
    // it holding [wordmark][win][wordmark] that slides right to left in two moves.
    useLayoutEffect(() => {
        const win = beltRef.current;
        const strip = stripRef.current;
        const source = visibleWordmark();
        if (!belt || !text || !win || !strip || !source || typeof strip.animate !== "function") return;
        const mark = source.getBoundingClientRect();
        const felt = document.querySelector<HTMLElement>('[data-part="felt"]')?.getBoundingClientRect() ?? mark;
        const board = document.querySelector<HTMLElement>('[data-part="board"]')?.getBoundingClientRect();
        // Grows with the table, so it reads the same on a laptop and a big screen.
        let scale = Math.min(1.35, Math.max(0.75, felt.width / 819));
        const items = Array.from(strip.children) as HTMLElement[];
        const [first, pill, second] = items;
        const onMark = source.matches(MARK_SELECTOR);
        // Tall enough that the pill's glow fades out on its own, not cut off in a box.
        const height = 110 * scale;
        const seats = Array.from(document.querySelectorAll('[data-part="seat"],[data-part="hero-seat"]'), el => el.getBoundingClientRect());
        let width: number;
        let top: number;
        let left: number;
        let turn: number;
        if (onMark) {
            // Phone (Dan, 12-08): the "52" mark stays put. The pill alone rides in a lane
            // just above it, between the board and the mark, centred on the felt, and as
            // wide as the felt allows without reaching a seat level with it.
            turn = MARK_TURN_PX;
            first.style.width = "0px";
            second.style.width = "0px";
            const laneTop = board ? board.bottom : mark.top - 48;
            const lane = Math.max(0, mark.top - laneTop);
            scale = Math.min(scale, (lane - 4) / pill.offsetHeight);
            const middle = laneTop + lane / 2;
            const centreX = felt.left + felt.width / 2;
            const pillHalf = (pill.offsetHeight * scale) / 2;
            const room = beltRoom(centreX, middle - pillHalf, middle + pillHalf, felt, seats);
            // Too tight to read with the hand name (a small phone): drop it, keep who won what.
            const hand = pill.querySelector<HTMLElement>(".b52-winner-belt__hand");
            if (hand && (room - 2 * turn) / pill.offsetWidth < Math.min(scale, MIN_READABLE_SCALE)) hand.style.display = "none";
            scale = Math.min(scale, (room - 2 * turn) / pill.offsetWidth);
            width = room;
            top = middle - height / 2;
            left = centreX - width / 2;
            pill.style.scale = String(scale);
            // The pill comes in at the right edge and goes out at the left, nothing else on the belt.
            strip.style.gap = `${width / 2 + (pill.offsetWidth * (scale - 1)) / 2}px`;
        } else {
            dressAsWordmark(first, source);
            dressAsWordmark(second, source);
            // The belt turns under half an "l" beyond whichever is wider, the pill or the
            // wordmark, so both disappear at the same place, like going round a roller.
            turn = (mark.width * WORDMARK_L_FRACTION) / 2;
            // Centred on the wordmark, but the pill never up into the community cards.
            const pillHalf = (pill.offsetHeight * scale) / 2;
            const middle = Math.max(board ? board.bottom + 4 + pillHalf : -Infinity, mark.top + mark.height / 2);
            top = middle - height / 2;
            const centreX = mark.left + mark.width / 2;
            // Never over a player.
            const room = beltRoom(centreX, middle - pillHalf, middle + pillHalf, felt, seats);
            scale = Math.min(scale, (room - 2 * turn) / pill.offsetWidth);
            pill.style.scale = String(scale);
            width = Math.min(Math.max(pill.offsetWidth * scale, mark.width) + 2 * turn, room);
            left = centreX - width / 2;
            // One on, one off: the next item comes in just as the last one goes (beltGap). The pill's scale doesn't
            // change its layout box, so add back the part of it that spills into the gap.
            strip.style.gap = `${beltGap(width) + (pill.offsetWidth * (scale - 1)) / 2}px`;
        }
        win.style.left = `${left}px`;
        win.style.top = `${top}px`;
        win.style.width = `${width}px`;
        win.style.height = `${height}px`;
        // Fades out across that half "l" only: the turn.
        const edge = `linear-gradient(90deg, transparent, #000 ${turn}px, #000 calc(100% - ${turn}px), transparent)`;
        win.style.setProperty("mask-image", edge);
        win.style.setProperty("-webkit-mask-image", edge);
        const centre = (el: HTMLElement) => el.offsetLeft + el.offsetWidth / 2;
        const [x0, x1, x2] = beltStops(width, [centre(first), centre(pill), centre(second)]);
        // On the wordmark, the real one steps aside while its stand-in rides the belt.
        if (!onMark) source.style.visibility = "hidden";
        // Ride in, then hold until the dealer button lands on the next hand's dealer
        // and a beat more (Dan, 12-08), then ride out. No new hand: ride out anyway.
        const animations: Animation[] = [];
        const slide = (from: number, to: number) => {
            const a = strip.animate([{ transform: `translate3d(${from}px, 0, 0)` }, { transform: `translate3d(${to}px, 0, 0)` }], {
                duration: BELT_MOVE_MS,
                easing: BELT_EASE,
                fill: "forwards"
            });
            animations.push(a);
            return a;
        };
        const started = performance.now();
        slide(x0, x1);
        const dealerSeat = (): Element | null => document.querySelector('[data-part="seat-dealer"]')?.closest('[data-part="seat"],[data-part="hero-seat"]') ?? null;
        const atStart = dealerSeat();
        let out = false;
        let after: ReturnType<typeof setTimeout> | undefined;
        const rideOut = () => {
            if (out) return;
            out = true;
            clearInterval(watch);
            clearTimeout(backstop);
            slide(x1, x2).onfinish = () => setText(null);
        };
        const watch = setInterval(() => {
            if (after === undefined && dealerButtonMoved(atStart, dealerSeat())) {
                // Never before the pill has finished riding in.
                const since = performance.now() - started;
                after = setTimeout(rideOut, Math.max(BELT_AFTER_DEALER_MS, BELT_MOVE_MS - since));
            }
        }, 100);
        const backstop = setTimeout(rideOut, BELT_MOVE_MS + BELT_MAX_HOLD_MS);
        return () => {
            clearInterval(watch);
            clearTimeout(backstop);
            if (after !== undefined) clearTimeout(after);
            animations.forEach(a => a.cancel());
            source.style.visibility = "";
        };
    }, [belt, text]);

    // The roll, in plain pixels measured once per banner, via the Web Animations
    // API: a pixel translate runs on the compositor, so it stays smooth while the
    // table re-renders. (Reduced motion keeps the CSS fade instead.)
    useLayoutEffect(() => {
        const track = trackRef.current;
        const pill = pillRef.current;
        if (belt || !text || !track || !pill || typeof pill.animate !== "function") return;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        // Keep the roll inside the felt's thin inner line (its dashed ::after oval, Dan
        // 12-08): the track spans that line edge to edge and is clipped to its exact
        // stadium shape, so the pill slides out from under the line on one side and
        // back under it on the other, never over a player.
        const felt = document.querySelector<HTMLElement>('[data-part="felt"]');
        const line = felt ? feltLineBox(felt) : null;
        if (line) {
            const row = track.getBoundingClientRect();
            track.style.left = `${line.left}px`;
            track.style.width = `${line.width}px`;
            track.style.clipPath = stadiumClipPath(line.width, line.top - row.top, line.height);
        } else if (felt) {
            const box = felt.getBoundingClientRect();
            const row = track.getBoundingClientRect();
            const chord = feltChord(
                { left: box.left, top: box.top, width: box.width, height: box.height, radius: parseFloat(getComputedStyle(felt).borderTopLeftRadius) },
                row.top + (row.height - pill.offsetHeight) / 2,
                row.top + (row.height + pill.offsetHeight) / 2,
                FELT_LINE_GAP_PX
            );
            if (chord) {
                track.style.left = `${chord.left}px`;
                track.style.width = `${chord.width}px`;
            }
        }
        // Behind every player (Dan, 12-08): the window inside the track has a hole
        // wherever a player sits (one box around their avatar, plate and cards), so the
        // pill passes under them.
        const win = windowRef.current;
        if (win) {
            const box = track.getBoundingClientRect();
            const holes: BannerHole[] = [];
            const PAD = 3;
            document.querySelectorAll<HTMLElement>('[data-part="seat"], [data-part="hero-seat"]').forEach(seat => {
                let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
                seat.querySelectorAll<HTMLElement>('[data-part="seat-avatar"], .badge-container, [data-part="hole-cards"] .fs-card, [data-part="hole-cards"] .card').forEach(el => {
                    const e = el.getBoundingClientRect();
                    if (e.width === 0 || e.height === 0) return;
                    l = Math.min(l, e.left); t = Math.min(t, e.top); r = Math.max(r, e.right); b = Math.max(b, e.bottom);
                });
                if (l === Infinity || b < box.top || t > box.bottom || r < box.left || l > box.right) return;
                holes.push({ left: l - box.left - PAD, top: t - box.top - PAD, width: r - l + 2 * PAD, height: b - t + 2 * PAD });
            });
            win.style.clipPath = holes.length ? holesClipPath(box.width, box.height, holes) : "";
        }
        const distance = winnerBannerRollDistance(track.clientWidth, pill.offsetWidth);
        // The tiny rotation stops Chrome snapping the layer to whole pixels (which
        // it does to keep text crisp): at this speed the pill moves ~1px a
        // frame, and snapping turns that into a visible judder.
        const roll = pill.animate([{ transform: "translate3d(0, 0, 0) rotate(0.01deg)" }, { transform: `translate3d(${-distance}px, 0, 0) rotate(0.01deg)` }], {
            duration: BANNER_MS,
            easing: "linear",
            fill: "forwards"
        });
        return () => roll.cancel();
    }, [belt, text]);

    if (!text) return null;

    // The winner's avatar (an NFT when they've linked one) leads the banner.
    const avatarUrl = winnerAddress ? getAvatarForAddress(winnerAddress) : null;

    if (belt) {
        return createPortal(
            <div key={text} ref={beltRef} className="b52-winner-belt" role="status" aria-live="polite">
                <div ref={stripRef} className="b52-winner-belt__strip">
                    <span className="b52-winner-belt__mark" aria-hidden="true" />
                    <div className="b52-winner-belt__pill">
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
                                {parts.hand && <span className="b52-winner-belt__hand">{parts.hand}</span>}
                            </>
                        ) : (
                            <span className="b52-winner-belt__text">{text}</span>
                        )}
                    </div>
                    <span className="b52-winner-belt__mark" aria-hidden="true" />
                </div>
            </div>,
            document.body
        );
    }

    // Portal to <body>: the banner rolls across the screen, so it must not be
    // positioned (or scaled) by the table stage it's mounted from. Keyed on the
    // text so a new pot restarts the roll.
    return createPortal(
        // The track is the visible window (the middle half of the screen); the
        // pill slides out of its right edge and into its left, like a train
        // through a tunnel, clipped rather than faded.
        <div key={text} ref={trackRef} className="b52-winner-banner-track" style={lane ? { top: lane.top, left: lane.left, width: lane.width } : { top }} role="status" aria-live="polite">
            <div ref={windowRef} className="b52-winner-banner-window">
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
            </div>
        </div>,
        document.body
    );
};

export default WinnerBanner;
