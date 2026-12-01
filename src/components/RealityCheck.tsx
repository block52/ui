import React from "react";
import { useLanguage } from "../i18n/useLanguage";
import { playedFor, stackDollars } from "../utils/realityCheck";

/** The club's time check at its tables (rg.realityCheckMinutes): how long, and what they sat down with against now. */
export const RealityCheck: React.FC<{ seatedAt: number; startStack: string; stack: string; onClose: () => void }> = ({ seatedAt, startStack, stack, onClose }) => {
    const { t } = useLanguage();
    return (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 px-4" role="dialog" aria-modal="true" aria-labelledby="reality-check-title">
            <div className="w-full max-w-sm rounded-2xl border border-violet-500/40 bg-gray-900/95 p-6 text-center shadow-2xl">
                <h2 id="reality-check-title" className="text-lg font-semibold text-white">
                    ⏱ {t("club.realityTitle")}
                </h2>
                <p className="mt-3 text-sm text-gray-300">{t("club.realityBody", { time: playedFor(Date.now() - seatedAt), start: stackDollars(startStack), now: stackDollars(stack) })}</p>
                <button type="button" autoFocus className="mt-5 w-full rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500" onClick={onClose}>
                    {t("club.realityContinue")}
                </button>
            </div>
        </div>
    );
};
