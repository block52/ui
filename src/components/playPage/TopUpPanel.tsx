import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { microToUsdc, usdcToMicroBigInt } from "@block52/poker-ui-core/constants/currency";
import { hasValue } from "@block52/ui-sdk/helpers";
import { calculateMaxTopUp, calculateMinTopUp, parseTopUpInput, sliderPercent } from "../../utils/topUpUtils";
import { useGameSettings } from "../../context/GameSettingsContext";
import styles from "./TopUpPanel.module.css";

export interface TopUpPanelProps {
    /** Micro-unit strings, as the table has them. */
    currentStack: string;
    minBuyIn: string;
    maxBuyIn: string;
    walletBalance: string;
    /** Out of the hand: the top-up can go now. In it, it waits for the next hand. */
    canTopUpNow: boolean;
    /** A top-up already waiting for the next hand (micro-units), if any. */
    queued: bigint | null;
    onClose: () => void;
    /** Buy now (micro-units). */
    onTopUp: (amountMicro: string) => Promise<void>;
    /** Buy once out of the hand (micro-units). */
    onQueue: (amountMicro: bigint) => void;
    onCancelQueued: () => void;
}

/**
 * Top up (ui#1031), opened from the table's chip. Type an amount, drag the
 * slider or hit MAX; the bar shows the stack now and after. Chips go on before
 * the next hand you play. Auto top-up is the small box at the bottom.
 */
export const TopUpPanel: React.FC<TopUpPanelProps> = ({ currentStack, minBuyIn, maxBuyIn, walletBalance, canTopUpNow, queued, onClose, onTopUp, onQueue, onCancelQueued }) => {
    const { autoRebuy, setAutoRebuy } = useGameSettings();
    const stack = microToUsdc(currentStack);
    const maxBuy = microToUsdc(maxBuyIn);
    const wallet = microToUsdc(walletBalance);
    const min = calculateMinTopUp(stack, microToUsdc(minBuyIn));
    const max = calculateMaxTopUp(stack, maxBuy, wallet);
    const room = max >= min && max > 0;

    const [text, setText] = useState(() => max.toFixed(2));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const amount = useMemo(() => parseTopUpInput(text, min, max), [text, min, max]);
    const shown = hasValue(amount) ? amount : 0;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const submit = async () => {
        if (!hasValue(amount)) return;
        const micro = usdcToMicroBigInt(amount);
        if (!canTopUpNow) {
            onQueue(micro);
            onClose();
            return;
        }
        setBusy(true);
        setError(null);
        try {
            await onTopUp(micro.toString());
            onClose();
        } catch (err) {
            console.error("Top-up failed:", err);
            setError("That didn't go through. Try again.");
        } finally {
            setBusy(false);
        }
    };

    return createPortal(
        <div className={styles.overlay} onMouseDown={e => e.target === e.currentTarget && onClose()} data-testid="top-up-panel">
            <div className={styles.panel} role="dialog" aria-label="Top up">
                <div className={styles.head}>
                    <h2 className={styles.title}>Top up</h2>
                    <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
                        ×
                    </button>
                </div>

                <div className={styles.stackRow}>
                    <span>
                        Stack <b>${stack.toFixed(2)}</b>
                    </span>
                    <span>
                        Max buy-in <b>${maxBuy.toFixed(2)}</b>
                    </span>
                </div>
                <div className={styles.bar} aria-hidden="true">
                    <i className={styles.barAdd} style={{ width: `${sliderPercent(stack + shown, 0, maxBuy)}%` }} />
                    <i className={styles.barNow} style={{ width: `${sliderPercent(stack, 0, maxBuy)}%` }} />
                </div>

                {room ? (
                    <>
                        <div className={styles.amountRow}>
                            <label className={styles.amount}>
                                <span>$</span>
                                <input
                                    inputMode="decimal"
                                    value={text}
                                    onChange={e => setText(e.target.value)}
                                    onBlur={() => hasValue(amount) && setText(amount.toFixed(2))}
                                    aria-label="Top-up amount"
                                />
                            </label>
                            <button type="button" className={styles.max} onClick={() => setText(max.toFixed(2))}>
                                MAX
                            </button>
                        </div>
                        <input
                            type="range"
                            className={styles.slider}
                            min={min}
                            max={max}
                            step={0.01}
                            value={shown}
                            onChange={e => setText(Number(e.target.value).toFixed(2))}
                            style={{ "--fill": `${sliderPercent(shown, min, max)}%` } as React.CSSProperties}
                            aria-label="Top-up amount"
                        />
                        <div className={styles.range}>
                            <span>${min.toFixed(2)}</span>
                            <span>Wallet ${wallet.toFixed(2)}</span>
                            <span>${max.toFixed(2)}</span>
                        </div>
                        <button type="button" className={styles.buy} disabled={!hasValue(amount) || busy} onClick={() => void submit()}>
                            {busy ? "Topping up…" : `Top up $${shown.toFixed(2)}`}
                        </button>
                        <p className={styles.when}>{canTopUpNow ? "Goes on your stack before the next hand." : "You're in this hand. It goes on before your next one."}</p>
                    </>
                ) : (
                    <p className={styles.full}>{wallet <= 0 ? "Your wallet is empty." : "You're at the max buy-in."}</p>
                )}

                {hasValue(queued) ? (
                    <div className={styles.queued}>
                        <span>${microToUsdc(queued.toString()).toFixed(2)} waiting for your next hand</span>
                        <button type="button" onClick={onCancelQueued}>
                            Cancel
                        </button>
                    </div>
                ) : null}
                {error ? <p className={styles.error}>{error}</p> : null}

                <label className={styles.auto} data-testid="auto-top-up">
                    <input type="checkbox" checked={autoRebuy !== "off"} onChange={e => setAutoRebuy(e.target.checked ? "full" : "off")} />
                    <span>Auto top-up</span>
                </label>
            </div>
        </div>,
        document.body
    );
};

export default TopUpPanel;
