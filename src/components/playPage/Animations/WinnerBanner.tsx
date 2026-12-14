import React, { useCallback, useEffect, useRef, useState } from "react";
import { useWinnerInfo } from "../../../hooks/game/useWinnerInfo";
import { type BannerParts, winnerBannerParts, winnerBannerText } from "../../../utils/winnerBanner";
import { BELT_MAX_TOTAL_MS, BELT_UNMOUNT_GRACE_MS } from "../../../utils/winnerBelt";
import { findFeltLogo } from "../../../utils/measureTable";
import { prefersReducedMotion } from "../../../utils/motion";
import { useProfileAvatar } from "../../../context/profile/ProfileAvatarContext";
import { hasElements } from "@block52/ui-sdk/helpers";
import BeltBanner from "./BeltBanner";
import RollBanner, { ROLL_MS } from "./RollBanner";

interface Banner {
    text: string;
    parts: BannerParts | null;
    /** The sole winner's address, for their avatar/NFT; null for a split pot. */
    winnerAddress: string | null;
    /** Rides the belt over the Flagship felt logo; otherwise rolls under the info bar. */
    belt: boolean;
}

/**
 * Last-pot winner banner (ui#848): a brief readout of who won the last pot and how
 * much, a calmer alternative to the gold celebration (ui#847). Handles split pots.
 *
 * This only decides what to show and for how long: the Flagship belt (BeltBanner)
 * when the felt logo is on screen, the roll (RollBanner) everywhere else.
 */
interface WinnerBannerProps {
    /** False hides the banner: a replay rolls it only once playback reaches the hand's end (winnerBannerAllowed). */
    active: boolean;
}

const WinnerBanner: React.FC<WinnerBannerProps> = ({ active }) => {
    const { winnerInfo } = useWinnerInfo();
    const { getAvatarForAddress } = useProfileAvatar();
    const [banner, setBanner] = useState<Banner | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    // The result on show: the table re-sends it while the hand ends, which mustn't restart the clock.
    const shown = useRef<string | null>(null);

    const clear = useCallback(() => {
        clearTimeout(timer.current);
        setBanner(null);
    }, []);

    // Stop the clock when the table closes.
    useEffect(() => () => clearTimeout(timer.current), []);

    useEffect(() => {
        if (!active) {
            shown.current = null; // a replay can roll the same win again once it reaches the end
            clear();
            return;
        }
        const text = winnerBannerText(winnerInfo);
        if (!text) {
            shown.current = null; // no winners this frame — leave the current banner to time out
            return;
        }
        if (text === shown.current) return; // the same result again: let it finish
        shown.current = text;
        const belt = !!findFeltLogo(document) && !prefersReducedMotion();
        setBanner({
            text,
            parts: winnerBannerParts(winnerInfo),
            winnerAddress: hasElements(winnerInfo) && winnerInfo.length === 1 ? winnerInfo[0].address : null,
            belt
        });
        clearTimeout(timer.current);
        // On the belt the ride out clears it; this is only a backstop.
        timer.current = setTimeout(() => setBanner(null), belt ? BELT_MAX_TOTAL_MS + BELT_UNMOUNT_GRACE_MS : ROLL_MS);
    }, [winnerInfo, active, clear]);

    if (!banner) return null;

    // The winner's avatar (an NFT when they've linked one) leads the banner.
    const avatarUrl = banner.winnerAddress ? getAvatarForAddress(banner.winnerAddress) : null;

    return banner.belt ? (
        <BeltBanner key={banner.text} text={banner.text} parts={banner.parts} avatarUrl={avatarUrl} onDone={clear} />
    ) : (
        <RollBanner key={banner.text} text={banner.text} avatarUrl={avatarUrl} />
    );
};

export default WinnerBanner;
