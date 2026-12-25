/**
 * Blinds & payouts (Dan, 12-08): a section of the Flagship settings menu at
 * sit-and-gos and tournaments, with two tabs: Blinds (the whole schedule,
 * ui#794) and Payouts (the prize places). It replaces the payout box that sat
 * in the bottom-right corner, so that corner stays clean.
 */
import React, { useState } from "react";
import { useBlindLevel } from "../../../../hooks/game/useBlindLevel";
import { useSitAndGoPayouts } from "../../../../hooks/game/useSitAndGoPayouts";
import { convertUSDCToNumber, formatForCashGame } from "@block52/poker-ui-core/utils/numberUtils";
import { hasContent, hasElements } from "@block52/ui-sdk/helpers";
import BlindSchedule from "../../BlindSchedule";
import styles from "./BlindsAndPayouts.module.css";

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

/** Whether this table has blinds or payouts to show (a sit-and-go or tournament). */
export const useHasBlindsAndPayouts = (): boolean => {
    const blindLevel = useBlindLevel();
    const { isSitAndGo, prizePool, places } = useSitAndGoPayouts();
    return blindLevel.isActive || (isSitAndGo && hasContent(prizePool) && hasElements(places));
};

export const BlindsAndPayouts: React.FC = () => {
    const blindLevel = useBlindLevel();
    const { isSitAndGo, prizePool, places } = useSitAndGoPayouts();
    const hasBlinds = blindLevel.isActive;
    const hasPayouts = isSitAndGo && hasContent(prizePool) && hasElements(places);
    const [tab, setTab] = useState<Tab>(hasBlinds ? "blinds" : "payouts");

    if (!hasBlinds && !hasPayouts) return null;
    const shown: Tab = tab === "payouts" && hasPayouts ? "payouts" : hasBlinds ? "blinds" : "payouts";

    return (
        <div className={styles.wrap} data-testid="blinds-and-payouts">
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

            {shown === "blinds" ? (
                <div className={styles.schedule}>
                    {/* Opens at the top: the tabs, then the level in play, big; the list scrolls below. */}
                    <BlindSchedule blindLevel={blindLevel} centred />
                </div>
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
    );
};

export default BlindsAndPayouts;
