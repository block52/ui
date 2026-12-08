/**
 * BlindSchedule (ui#794): this game's blind ladder, the current level big with
 * its countdown and what's next, then every level. Shared by the Blinds modal
 * (old headers) and the Flagship blinds token's panel.
 */
import React from "react";
import { isNullish } from "@block52/ui-sdk/helpers";
import { formatChipCount } from "@block52/poker-ui-core/utils/potDisplayUtils";
import type { BlindLevelInfo } from "../../hooks/game/useBlindLevel";
import { buildBlindLadder, formatBlindCountdown } from "../../utils/blindStructure";
import styles from "./BlindsButton.module.css";

/** "800/1,600" → "800 / 1,600": spaced slash reads cleaner in a list. */
const spacedBlinds = (formatted: string): string => formatted.replace("/", " / ");

interface BlindScheduleProps {
    blindLevel: BlindLevelInfo;
    /** Set on the current level's row, so the opener can scroll it into view. */
    currentRowRef?: React.Ref<HTMLSpanElement>;
    /** Centre everything, in even columns (the Flagship settings section, Dan 12-08). */
    centred?: boolean;
}

export const BlindSchedule: React.FC<BlindScheduleProps> = ({ blindLevel, currentRowRef, centred = false }) => {
    const { rows, hasFullSchedule, hasAnte } = buildBlindLadder(blindLevel);
    // When every level is the same length, say it once ("3-minute levels") instead
    // of repeating it down a column; a Min column appears only when lengths vary.
    const lengths = new Set(rows.map(row => row.minutes));
    const uniformMinutes = lengths.size === 1 ? rows[0]?.minutes : undefined;
    const showMinColumn = isNullish(uniformMinutes) && rows.some(row => !isNullish(row.minutes));
    const columns = ["auto", "1fr", hasAnte ? "auto" : "", showMinColumn ? "auto" : ""].filter(Boolean).join(" ");
    const columnCount = 2 + (hasAnte ? 1 : 0) + (showMinColumn ? 1 : 0);
    const gridColumns = centred ? `repeat(${columnCount}, 1fr)` : columns;
    const align = centred ? styles.centre : styles.right;
    const current = rows.find(row => row.isCurrent);
    const next = rows.find(row => row.isNext);

    return (
        <div className={styles.schedule}>
            {/* Where you are now: the current level, big, and what's next. */}
            {!isNullish(current) && (
                <div className={`${styles.hero} ${centred ? styles.heroCentred : ""}`} data-part="blinds-hero">
                    <div className={styles.heroTop}>
                        <span className={styles.heroLevel}>{isNullish(current.level) ? "Now" : `Level ${current.level}`}</span>
                        {blindLevel.hasTimer && (
                            <span className={styles.heroTimer}>
                                <span
                                    className={`${styles.countdown} ${blindLevel.secondsRemaining < 0 ? styles.countdownOvertime : ""}`}
                                    data-testid="blinds-panel-countdown"
                                >
                                    {formatBlindCountdown(blindLevel.secondsRemaining)}
                                </span>
                            </span>
                        )}
                    </div>
                    <div className={styles.heroBlinds}>{spacedBlinds(current.blindsFormatted)}</div>
                    {current.ante > 0 && <div className={styles.heroSub}>Ante {formatChipCount(current.ante)}</div>}
                    {!isNullish(next) && <div className={styles.heroSub}>Next {next.isBreak ? "Break" : spacedBlinds(next.blindsFormatted)}</div>}
                </div>
            )}

            <div className={styles.list} style={{ gridTemplateColumns: gridColumns }}>
                <span className={`${styles.colHead} ${align}`}>Lvl</span>
                <span className={`${styles.colHead} ${align}`}>Blinds</span>
                {hasAnte && <span className={`${styles.colHead} ${align}`}>Ante</span>}
                {showMinColumn && <span className={`${styles.colHead} ${align}`}>Min</span>}

                {rows.map((row, index) => {
                    const state = row.isCurrent ? styles.rowCurrent : row.isPast ? styles.rowPast : "";
                    const stripe = index % 2 === 1 ? styles.rowStripe : "";
                    const cell = `${styles.cell} ${align} ${stripe} ${state}`;
                    const testId = row.isCurrent
                        ? "blinds-row-current"
                        : row.isNext
                          ? "blinds-row-next"
                          : row.isPast
                            ? "blinds-row-past"
                            : "blinds-row-upcoming";
                    return (
                        <React.Fragment key={isNullish(row.level) ? `row-${index}` : row.level}>
                            <span ref={row.isCurrent ? currentRowRef : undefined} className={`${cell} ${styles.lvl}`} data-testid={testId}>
                                {isNullish(row.level) ? (row.isCurrent ? "Now" : "Next") : row.level}
                            </span>
                            <span className={`${cell} ${styles.blinds}`}>{row.isBreak ? "Break" : spacedBlinds(row.blindsFormatted)}</span>
                            {hasAnte && <span className={cell}>{row.ante > 0 && !row.isBreak ? formatChipCount(row.ante) : "—"}</span>}
                            {showMinColumn && <span className={cell}>{isNullish(row.minutes) ? "—" : row.minutes}</span>}
                        </React.Fragment>
                    );
                })}
            </div>

            {!isNullish(uniformMinutes) && (
                <div className={styles.footer} data-testid="blinds-panel-level-length">
                    {uniformMinutes}-minute levels
                </div>
            )}
            {!hasFullSchedule && (
                <div className={styles.footer} data-testid="blinds-panel-partial">
                    Only the current and next levels are known for this table.
                </div>
            )}
        </div>
    );
};

export default BlindSchedule;
