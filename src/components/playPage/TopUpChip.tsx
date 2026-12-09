import React, { useState } from "react";
import { NonPlayerActionType, type LegalActionDTO } from "@block52/poker-vm-sdk";
import { TopUpPanel } from "./TopUpPanel";
import { useQueuedTopUp } from "../../hooks/game/useQueuedTopUp";
import { useTableTopUp } from "../../hooks/game/useTableTopUp";
import type { NetworkEndpoints } from "../../context/NetworkContext";
import { useLanguage } from "../../i18n/useLanguage";
import { hasValue } from "@block52/ui-sdk/helpers";
import styles from "./ProvablyFair/ProvablyFair.module.css";

export interface TopUpChipProps {
    tableId: string;
    network: NetworkEndpoints;
    legalActions: LegalActionDTO[];
    /** Micro-unit strings, as the table has them. */
    currentStack: string;
    minBuyIn: string;
    maxBuyIn: string;
    walletBalance: string;
    /** Called after chips are bought (to refresh the wallet balance). */
    onToppedUp?: () => void;
}

/** A small poker chip, drawn in the icon colour. */
const ChipIcon: React.FC = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" className={styles.badgeIcon}>
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" strokeWidth="2" />
        {[0, 60, 120, 180, 240, 300].map(deg => (
            <rect key={deg} x="10.9" y="1.6" width="2.2" height="4" rx="0.6" fill="currentColor" transform={`rotate(${deg} 12 12)`} />
        ))}
    </svg>
);

/**
 * Top-up chip (ui#1031): sits in the table's top tools beside the provably fair
 * shield, the radio and the cog, and opens the Top up panel. It replaces the
 * floating "Top-up chips" button. Always clickable: mid-hand, a top-up waits
 * (useQueuedTopUp) and goes on before the next hand; the chip lights up meanwhile.
 */
export const TopUpChip: React.FC<TopUpChipProps> = ({ tableId, network, legalActions, currentStack, minBuyIn, maxBuyIn, walletBalance, onToppedUp }) => {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const { topUp } = useTableTopUp(tableId, network);
    const canTopUpNow = legalActions.some(a => a.action === NonPlayerActionType.TOP_UP);
    const { queued, queue, cancel } = useQueuedTopUp({ canTopUpNow, stack: currentStack, maxBuyIn, wallet: walletBalance, topUp, onSent: onToppedUp });

    return (
        <>
            <button
                type="button"
                className={styles.badge}
                onClick={() => setOpen(true)}
                title={t("felt.topUp")}
                aria-label={t("felt.topUp")}
                data-testid="top-up-chip"
                data-queued={hasValue(queued) ? "true" : undefined}
                style={hasValue(queued) ? { borderColor: "#a78bfa" } : undefined}
            >
                <ChipIcon />
            </button>
            {open ? (
                <TopUpPanel
                    currentStack={currentStack}
                    minBuyIn={minBuyIn}
                    maxBuyIn={maxBuyIn}
                    walletBalance={walletBalance}
                    canTopUpNow={canTopUpNow}
                    queued={queued}
                    onClose={() => setOpen(false)}
                    onQueue={queue}
                    onCancelQueued={cancel}
                    onTopUp={async amount => {
                        await topUp(amount);
                        onToppedUp?.();
                    }}
                />
            ) : null}
        </>
    );
};

export default TopUpChip;
