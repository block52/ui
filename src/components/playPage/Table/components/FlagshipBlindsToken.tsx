/**
 * The Flagship blinds token (Dan, 12-08): a small chip right after the stakes in
 * the top bar, on sit-and-gos and tournaments. Tap it for a panel with two tabs:
 * Blinds (the whole schedule, ui#794) and Payouts (the prize places). It replaces
 * the payout box that sat in the bottom-right corner, so that corner stays clean.
 *
 * Non-modal: the table stays live behind it. Closes on a second tap, a tap
 * outside or Esc.
 */
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FaLayerGroup } from "react-icons/fa";
import { useBlindLevel } from "../../../../hooks/game/useBlindLevel";
import { useSitAndGoPayouts } from "../../../../hooks/game/useSitAndGoPayouts";
import { convertUSDCToNumber, formatForCashGame } from "@block52/poker-ui-core/utils/numberUtils";
import { hasContent, hasElements } from "@block52/ui-sdk/helpers";
import BlindSchedule from "../../BlindSchedule";
import styles from "./FlagshipBlindsToken.module.css";

type Tab = "blinds" | "payouts";

const PLACE_LABELS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];
const ordinal = (place: number): string => PLACE_LABELS[place - 1] ?? `${place}th`;
const percentOf = (payout: string, prizePool: string): string => {
    const pool = BigInt(prizePool);
    if (pool <= 0n) return "0%";
    const pct = Number((BigInt(payout) * 10000n) / pool) / 100;
    return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
};
/** Whole dollars lose their ".00" (Dan's no-cents rule). */
const money = (raw: string): string => {
    const s = formatForCashGame(convertUSDCToNumber(raw));
    return s.endsWith(".00") ? s.slice(0, -3) : s;
};

/** The gap (px) the panel keeps from the top bar and the window's sides. */
const PANEL_MARGIN = 8;

export const FlagshipBlindsToken: React.FC = () => {
    const blindLevel = useBlindLevel();
    const { isSitAndGo, prizePool, places } = useSitAndGoPayouts();
    const hasBlinds = blindLevel.isActive;
    const hasPayouts = isSitAndGo && hasContent(prizePool) && hasElements(places);

    const [isOpen, setIsOpen] = useState(false);
    const [tab, setTab] = useState<Tab>("blinds");
    const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
    const tokenRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const currentRowRef = useRef<HTMLSpanElement>(null);

    const close = useCallback(() => setIsOpen(false), []);
    const toggle = useCallback(() => {
        setIsOpen(open => {
            if (!open) setTab(hasBlinds ? "blinds" : "payouts");
            return !open;
        });
    }, [hasBlinds]);

    // Place the panel under the token, kept inside the window.
    useLayoutEffect(() => {
        if (!isOpen) return;
        const place = () => {
            const token = tokenRef.current?.getBoundingClientRect();
            const width = panelRef.current?.offsetWidth ?? 320;
            if (!token) return;
            const bar = tokenRef.current?.closest("[data-part='fs-topbar']")?.getBoundingClientRect();
            const top = Math.round((bar?.bottom ?? token.bottom) + PANEL_MARGIN);
            // On a phone it sits centred; wider, it drops from the token.
            const left = Math.round(
                window.innerWidth < 480
                    ? (window.innerWidth - width) / 2
                    : Math.min(Math.max(PANEL_MARGIN, token.left - 16), window.innerWidth - width - PANEL_MARGIN)
            );
            setPos({ top, left });
        };
        place();
        window.addEventListener("resize", place);
        return () => window.removeEventListener("resize", place);
    }, [isOpen]);

    // Open on the level in play.
    useEffect(() => {
        if (isOpen && tab === "blinds") currentRowRef.current?.scrollIntoView?.({ block: "nearest" });
    }, [isOpen, tab]);

    // A tap outside or Esc closes it.
    useEffect(() => {
        if (!isOpen) return;
        const onDown = (e: PointerEvent) => {
            const target = e.target as Node;
            if (panelRef.current?.contains(target) || tokenRef.current?.contains(target)) return;
            close();
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") close();
        };
        document.addEventListener("pointerdown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [isOpen, close]);

    // Cash games: fixed blinds, no prizes, no token.
    if (!hasBlinds && !hasPayouts) return null;

    const shown: Tab = tab === "payouts" && hasPayouts ? "payouts" : hasBlinds ? "blinds" : "payouts";

    return (
        <>
            <button
                ref={tokenRef}
                type="button"
                className={styles.token}
                onClick={toggle}
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                title="Blinds and payouts"
                aria-label="Blinds and payouts"
                data-testid="fs-blinds-token"
            >
                <FaLayerGroup size={10} />
            </button>

            {isOpen && (
                <div
                    ref={panelRef}
                    role="dialog"
                    aria-label="Blinds and payouts"
                    className={styles.panel}
                    style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden" }}
                    data-testid="fs-blinds-panel"
                >
                    <div className={styles.inner}>
                        {hasBlinds && hasPayouts && (
                            <div className={styles.tabs} role="tablist">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={shown === "blinds"}
                                    className={`${styles.tab} ${shown === "blinds" ? styles.tabOn : ""}`}
                                    onClick={() => setTab("blinds")}
                                    data-testid="fs-blinds-tab-blinds"
                                >
                                    Blinds
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={shown === "payouts"}
                                    className={`${styles.tab} ${shown === "payouts" ? styles.tabOn : ""}`}
                                    onClick={() => setTab("payouts")}
                                    data-testid="fs-blinds-tab-payouts"
                                >
                                    Payouts
                                </button>
                            </div>
                        )}

                        <div className={styles.body}>
                            {shown === "blinds" ? (
                                <BlindSchedule blindLevel={blindLevel} currentRowRef={currentRowRef} />
                            ) : (
                                <div className={styles.payouts} data-testid="fs-payouts">
                                    <div className={styles.pool}>
                                        <span className={styles.poolLabel}>Prize pool</span>
                                        <span className={styles.poolValue}>{money(prizePool ?? "0")}</span>
                                    </div>
                                    <ul className={styles.places}>
                                        {places.map(({ place, payout }) => (
                                            <li key={place} className={styles.place} data-testid={`fs-payout-place-${place}`}>
                                                <span className={styles.placeName}>{ordinal(place)}</span>
                                                <span className={styles.placePct}>{percentOf(payout, prizePool ?? "0")}</span>
                                                <span className={styles.placeAmount}>{money(payout)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default FlagshipBlindsToken;
