import React, { useEffect, useState } from "react";
import { useClubApi } from "../context/ClubApiContext";
import { useLanguage } from "../i18n/useLanguage";
import useUserWalletConnect from "../hooks/wallet/useUserWalletConnect";
import { isEthAddress, returnUrlFor, showBuyWithCard, type OnRampAvailability } from "../utils/buyWithCard";

/**
 * "Buy USDC with a card" on a Circle's lobby page, when the Circle offers it (cashier.onRamp) through its own account
 * with a card provider. The provider's page opens in a new tab; the USDC lands in the player's own Ethereum wallet,
 * and they deposit it as usual. Hidden when the Circle has it off or hasn't finished setting it up.
 */
export const ClubBuyWithCard: React.FC<{ handle: string; className: string }> = ({ handle, className }) => {
    const api = useClubApi();
    const { t } = useLanguage();
    const { address: connected } = useUserWalletConnect();
    const [offer, setOffer] = useState<OnRampAvailability | null>(null);
    const [wallet, setWallet] = useState("");
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!api) return;
        let live = true;
        api.getClubOnRamp(handle).then(
            r => live && setOffer(r),
            () => live && setOffer(null)
        );
        return () => {
            live = false;
        };
    }, [api, handle]);

    // A connected Ethereum wallet fills itself in; the player can still type another.
    useEffect(() => {
        if (connected && isEthAddress(connected)) setWallet(w => w || connected);
    }, [connected]);

    if (!api || !showBuyWithCard(offer)) return null;
    const provider = offer.providerName;

    const go = async () => {
        if (!isEthAddress(wallet)) {
            setMessage({ ok: false, text: t("club.buyCardBadWallet") });
            return;
        }
        // Open the tab now, while it still counts as the player's click, then point it at the provider.
        const tab = window.open("", "_blank");
        setBusy(true);
        try {
            const page = await api.getClubOnRamp(handle, wallet.trim(), returnUrlFor(window.location.origin, handle));
            if (!page.url) throw new Error(page.reason ?? "no page");
            if (tab) tab.location.href = page.url;
            else window.location.href = page.url;
            setMessage({ ok: true, text: t("club.buyCardOpened", { provider }) });
        } catch (err) {
            console.error("Buy with card: couldn't get the provider's page:", err);
            tab?.close();
            setMessage({ ok: false, text: t("club.buyCardFailed", { provider }) });
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className={`${className} p-5 space-y-3`} data-testid="club-buy-with-card">
            <div className="font-semibold text-white">💳 {t("club.buyCard")}</div>
            <p className="text-sm text-gray-300">{t("club.buyCardHow", { provider })}</p>
            {offer.sandbox && <p className="text-xs text-amber-300">{t("club.buyCardTestMode", { provider })}</p>}
            <div className="flex flex-col sm:flex-row gap-2">
                <input
                    className="w-full rounded-lg border border-gray-600 bg-gray-950 px-3 py-2 text-sm text-white font-mono"
                    placeholder={t("club.buyCardWallet")}
                    aria-label={t("club.buyCardWallet")}
                    value={wallet}
                    onChange={e => setWallet(e.target.value)}
                    spellCheck={false}
                />
                <button type="button" onClick={go} disabled={busy || !wallet} className="shrink-0 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                    {t("club.buyCardContinue", { provider })}
                </button>
            </div>
            {message && <p className={`text-sm ${message.ok ? "text-emerald-300" : "text-rose-300"}`}>{message.text}</p>}
        </section>
    );
};
