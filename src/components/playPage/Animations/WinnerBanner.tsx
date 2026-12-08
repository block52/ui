import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useWinnerInfo } from "../../../hooks/game/useWinnerInfo";
import { type BannerHole, feltChord, feltLineBox, holesClipPath, stadiumClipPath } from "../../../utils/feltChord";
import { type BannerLane, winnerBannerFeltLane, winnerBannerLane, winnerBannerRollDistance, winnerBannerText, winnerBannerTop } from "../../../utils/winnerBanner";
import { measureBannerLaneInput, measureFeltLaneInput } from "../../../utils/winnerBannerLayout";
import { useProfileAvatar } from "../../../context/profile/ProfileAvatarContext";
import { NftAvatarImage } from "../../profile/NftAvatarImage";
import { hasElements } from "@block52/ui-sdk/helpers";
import "./WinnerBanner.css";

/** How long the last-pot banner takes to roll across, end to end (ms). */
const BANNER_MS = 15000;
/** How far inside the table's oval line the banner's window stops (px). */
const FELT_LINE_GAP_PX = 6;

/**
 * Last-pot winner banner (ui#848): a brief, non-intrusive readout of who won the
 * last pot and how much. After a pot is awarded it rolls right-to-left across the
 * middle of the screen above the table, in and out through invisible edges — a
 * calmer alternative to the gold celebration (ui#847) that still tells you who won. Handles split pots.
 */
interface WinnerBannerProps {
    /** False hides the banner: a replay rolls it only once playback reaches the hand's end (winnerBannerAllowed). */
    active: boolean;
}

const WinnerBanner: React.FC<WinnerBannerProps> = ({ active }) => {
    const { winnerInfo } = useWinnerInfo();
    const { getAvatarForAddress } = useProfileAvatar();
    const [text, setText] = useState<string | null>(null);
    // The sole winner's address, for their avatar/NFT; null for a split pot.
    const [winnerAddress, setWinnerAddress] = useState<string | null>(null);
    // Measured when a banner starts, so it clears the header at any window size.
    const [top, setTop] = useState<number>(() => winnerBannerTop(null));
    // On the Flagship table: the clear strip between the top bar and the top seat, so it never crosses anyone's cards.
    const [lane, setLane] = useState<BannerLane | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const trackRef = useRef<HTMLDivElement>(null);
    const pillRef = useRef<HTMLDivElement>(null);
    const windowRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!active) {
            setText(null);
            return;
        }
        const next = winnerBannerText(winnerInfo);
        if (!next) return; // no winners this frame — leave the current banner to time out
        setText(next);
        setTop(winnerBannerTop(document.querySelector(".sub-header")?.getBoundingClientRect().bottom ?? null));
        // First choice: across the felt, between the top player's spot and the pot.
        const feltInput = measureFeltLaneInput(document);
        const feltLane = feltInput ? winnerBannerFeltLane(feltInput) : null;
        const laneInput = feltLane ? null : measureBannerLaneInput(document);
        setLane(feltLane ?? (laneInput ? winnerBannerLane(laneInput) : null));
        setWinnerAddress(hasElements(winnerInfo) && winnerInfo.length === 1 ? winnerInfo[0].address : null);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setText(null), BANNER_MS);
        return () => {
            if (timer.current) clearTimeout(timer.current);
        };
    }, [winnerInfo, active]);

    // The roll, in plain pixels measured once per banner, via the Web Animations
    // API: a pixel translate runs on the compositor, so it stays smooth while the
    // table re-renders. (Reduced motion keeps the CSS fade instead.)
    useLayoutEffect(() => {
        const track = trackRef.current;
        const pill = pillRef.current;
        if (!text || !track || !pill || typeof pill.animate !== "function") return;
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
    }, [text]);

    if (!text) return null;

    // The winner's avatar (an NFT when they've linked one) leads the banner.
    const avatarUrl = winnerAddress ? getAvatarForAddress(winnerAddress) : null;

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
