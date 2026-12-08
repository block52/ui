import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { useLanguage } from "../../i18n/useLanguage";
import { useCosmosWallet } from "../../hooks/wallet/useCosmosWallet";
import { useWalletHistory } from "../../hooks/wallet/useWalletHistory";
import { TrendChart } from "../../components/charts/Charts";
import { cashBlind } from "../../utils/blindsLabel";
import { historyFull, historyLabel } from "../../utils/walletHistory";
import useUserWalletConnect from "../../hooks/wallet/useUserWalletConnect";
import { WithdrawalModal, USDCDepositModal } from "../../components/modals";
import TransactionPanel from "../../components/TransactionPanel";
import CosmosWalletPage from "../../components/CosmosWalletPage";
import { formatMicroAsUsdc } from "@block52/poker-ui-core/constants/currency";
import { clearCosmosData, getCosmosMnemonic } from "../../utils/cosmos";
import { clearCosmosClient } from "../../utils/cosmos/client";
import { hasContent, hasElements } from "@block52/ui-sdk/helpers";
import { usdcMicroOf } from "../../utils/siteNav";
import { SEND_PARAM, balanceParts, importStep, phraseWords } from "../../utils/walletView";
import { useWalletSetup, type NewWallet } from "../../hooks/wallet/useWalletSetup";
import { NavGlyph } from "../../components/nav/NavGlyph";
import styles from "./WalletHome.module.css";

/**
 * The Wallet page (Flagship look): the balance with Deposit / Withdraw / Send,
 * your Block52 address (copy, QR), the recovery phrase behind a warning, the
 * Web3 wallet, and your recent activity. "Import a wallet" brings in one the player
 * already has (from another Circle or device) by its recovery phrase. With no wallet
 * on this device it shows the create / import screen.
 */
const WalletHome: React.FC = () => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const wallet = useCosmosWallet();
    const { open: openWeb3, disconnect: disconnectWeb3, isConnected: web3Connected, address: web3Address } = useUserWalletConnect();
    const [showDeposit, setShowDeposit] = useState(false);
    const [showWithdraw, setShowWithdraw] = useState(false);
    const [showQr, setShowQr] = useState(false);
    const [showPhrase, setShowPhrase] = useState(false);
    const [copied, setCopied] = useState<string | null>(null);
    const setup = useWalletSetup();
    const [showImport, setShowImport] = useState(false);
    const [importPhrase, setImportPhrase] = useState("");
    const [importNote, setImportNote] = useState<"same" | null>(null);
    // The imported wallet waiting for the player to confirm replacing this one.
    const [pending, setPending] = useState<NewWallet | null>(null);
    // Before the early return below: hooks must run on every render.
    const history = useWalletHistory(wallet.address, usdcMicroOf(wallet.balance));

    if (!hasContent(wallet.address)) return <CosmosWalletPage />;

    const address = wallet.address;
    const usdc = formatMicroAsUsdc(usdcMicroOf(wallet.balance), 6);
    const big = balanceParts(usdc);
    const mnemonic = getCosmosMnemonic();

    const copy = async (text: string, what: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(what);
            window.setTimeout(() => setCopied(null), 1600);
        } catch (err) {
            console.error("Could not copy:", err);
        }
    };

    const openImport = () => {
        setShowImport(true);
        setImportPhrase("");
        setImportNote(null);
        setPending(null);
    };

    const closeImport = () => {
        setShowImport(false);
        setImportPhrase("");
        setImportNote(null);
        setPending(null);
    };

    const adoptWallet = (next: NewWallet) => {
        clearCosmosData();
        clearCosmosClient();
        setup.save(next);
        window.location.reload();
    };

    const checkImport = async () => {
        setImportNote(null);
        setPending(null);
        const next = await setup.restore(importPhrase);
        if (!next) return;
        const step = importStep(address, next.address, usdcMicroOf(wallet.balance), hasElements(history.points));
        if (step === "same") setImportNote("same");
        else if (step === "swap") adoptWallet(next);
        else setPending(next);
    };

    return (
        <div className={styles.page}>
            <div className={styles.backdrop} aria-hidden="true">
                <i />
                <i />
            </div>

            <div className={styles.top}>
                <section className={`${styles.box} ${styles.balance}`}>
                    <div className={styles.eyebrow}>{t("wallet.balance")}</div>
                    <div className={styles.bignum}>
                        {big.whole}
                        <small>{big.cents}</small>
                    </div>
                    <p className={styles.muted}>{t("wallet.balanceSub")}</p>
                    <div className={styles.actions}>
                        <button type="button" className={styles.act} onClick={() => setShowDeposit(true)}>
                            <span className={`${styles.ic} ${styles.icGood}`}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M12 4v13M6 11l6 6 6-6M5 20h14" />
                                </svg>
                            </span>
                            <b>{t("wallet.deposit")}</b>
                            <small>{t("wallet.depositSub")}</small>
                        </button>
                        <button type="button" className={styles.act} onClick={() => setShowWithdraw(true)}>
                            <span className={`${styles.ic} ${styles.icVi}`}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M12 20V7M6 13l6-6 6 6M5 4h14" />
                                </svg>
                            </span>
                            <b>{t("wallet.withdraw")}</b>
                            <small>{t("wallet.withdrawSub")}</small>
                        </button>
                        <button type="button" className={styles.act} onClick={() => navigate(`/?${SEND_PARAM}=1`)}>
                            <span className={`${styles.ic} ${styles.icCy}`}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />
                                </svg>
                            </span>
                            <b>{t("wallet.send")}</b>
                            <small>{t("wallet.sendSub")}</small>
                        </button>
                        <button type="button" className={styles.act} onClick={openImport} aria-expanded={showImport}>
                            <span className={`${styles.ic} ${styles.icAmber}`}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M15 7a4 4 0 1 1-3.9 4.9L4 19v-3h3v-3h3l1.1-1.1A4 4 0 0 1 15 7z" />
                                    <circle cx="16" cy="10" r="1" />
                                </svg>
                            </span>
                            <b>{t("wallet.import")}</b>
                            <small>{t("wallet.importSub")}</small>
                        </button>
                    </div>
                    {showImport ? (
                        <div className={styles.importBox} role="region" aria-label={t("wallet.import")}>
                            <div className={styles.eyebrow}>{t("wallet.import")}</div>
                            <p className={styles.muted}>{t("welcome.restoreLead")}</p>
                            <textarea
                                className={styles.phraseInput}
                                value={importPhrase}
                                onChange={e => {
                                    setImportPhrase(e.target.value);
                                    setPending(null);
                                    setImportNote(null);
                                }}
                                placeholder={t("welcome.restorePlaceholder")}
                                aria-label={t("wallet.import")}
                                rows={3}
                                spellCheck={false}
                                autoCapitalize="off"
                                autoComplete="off"
                                autoCorrect="off"
                            />
                            {setup.error === "phrase" ? <p className={styles.bad}>{t("welcome.phraseError")}</p> : null}
                            {importNote === "same" ? <p className={styles.muted}>{t("wallet.importSame")}</p> : null}
                            {pending ? <p className={styles.warn}>{t("wallet.importWarn")}</p> : null}
                            <div className={styles.btns}>
                                {pending ? (
                                    <button type="button" className={styles.btnDanger} onClick={() => adoptWallet(pending)}>
                                        {t("wallet.importConfirm")}
                                    </button>
                                ) : (
                                    <button type="button" className={styles.btnGrad} disabled={setup.busy || !hasContent(importPhrase.trim())} onClick={() => void checkImport()}>
                                        {t("welcome.restore")}
                                    </button>
                                )}
                                <button type="button" className={styles.btnO} onClick={closeImport}>
                                    {t("buyIn.cancel")}
                                </button>
                            </div>
                        </div>
                    ) : null}
                </section>

                <div className={styles.col}>
                    <section className={styles.box}>
                        <div className={styles.row}>
                            <div className={styles.eyebrow}>{t("wallet.address")}</div>
                            <span className={styles.pill}>{t("wallet.onlyYou")}</span>
                        </div>
                        <div className={styles.addr}>
                            <span>{address}</span>
                            <button type="button" className={styles.copy} onClick={() => copy(address, "address")}>
                                {copied === "address" ? t("wallet.copied") : t("wallet.copy")}
                            </button>
                        </div>
                        <div className={styles.btns}>
                            <button type="button" className={styles.btnO} onClick={() => setShowQr(s => !s)} aria-expanded={showQr}>
                                {showQr ? t("wallet.hideQr") : t("wallet.showQr")}
                            </button>
                        </div>
                        {showQr ? (
                            <div className={styles.qr}>
                                <QRCodeSVG value={address} size={180} level="M" bgColor="#ffffff" fgColor="#07060d" />
                            </div>
                        ) : null}
                    </section>

                    <section className={styles.box}>
                        <div className={styles.eyebrow}>{t("wallet.web3")}</div>
                        {web3Connected && hasContent(web3Address) ? (
                            <>
                                <div className={styles.addr}>
                                    <span>{web3Address}</span>
                                    <button type="button" className={styles.copy} onClick={() => copy(web3Address, "web3")}>
                                        {copied === "web3" ? t("wallet.copied") : t("wallet.copy")}
                                    </button>
                                </div>
                                <div className={styles.btns}>
                                    <button type="button" className={styles.btnO} onClick={() => disconnectWeb3()}>
                                        {t("wallet.disconnect")}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <p className={styles.muted}>{t("wallet.web3Sub")}</p>
                                <div className={styles.btns}>
                                    <button type="button" className={styles.btnGrad} onClick={() => openWeb3()}>
                                        {t("wallet.connect")}
                                    </button>
                                </div>
                            </>
                        )}
                    </section>

                    {hasContent(mnemonic) ? (
                        <section className={styles.box}>
                            <div className={styles.row}>
                                <div className={styles.eyebrow}>{t("wallet.phrase")}</div>
                                <NavGlyph icon="key" />
                            </div>
                            <p className={styles.warn}>{t("wallet.phraseWarn")}</p>
                            {showPhrase ? (
                                <ol className={styles.words}>
                                    {phraseWords(mnemonic).map((w, i) => (
                                        <li key={i}>
                                            <i>{i + 1}</i>
                                            {w}
                                        </li>
                                    ))}
                                </ol>
                            ) : null}
                            <div className={styles.btns}>
                                <button type="button" className={styles.btnO} onClick={() => setShowPhrase(s => !s)} aria-expanded={showPhrase}>
                                    {showPhrase ? t("wallet.hidePhrase") : t("wallet.showPhrase")}
                                </button>
                                {showPhrase ? (
                                    <button type="button" className={styles.btnO} onClick={() => copy(mnemonic, "phrase")}>
                                        {copied === "phrase" ? t("wallet.copied") : t("wallet.copy")}
                                    </button>
                                ) : null}
                                <button type="button" className={styles.btnText} onClick={openImport}>
                                    {t("wallet.switch")}
                                </button>
                            </div>
                        </section>
                    ) : null}
                </div>
            </div>

            <section className={styles.activity}>
                <div className={styles.secHead}>
                    <h2>{t("wallet.history")}</h2>
                    <p>{t("wallet.historySub")}</p>
                </div>
                <div className="b52c-card p-5">
                    {history.loading ? (
                        <p className={styles.muted}>…</p>
                    ) : hasElements(history.points) ? (
                        <TrendChart
                            points={history.points}
                            height={220}
                            format={v => cashBlind(String(Math.round(v * 100) / 100))}
                            axisFormat={v => cashBlind(String(v))}
                            label={historyLabel}
                            full={historyFull}
                            ariaLabel={t("wallet.history")}
                        />
                    ) : (
                        <p className={styles.muted}>{t("wallet.historyEmpty")}</p>
                    )}
                </div>
            </section>

            <section className={styles.activity}>
                <div className={styles.secHead}>
                    <h2>{t("wallet.activity")}</h2>
                    <p>{t("wallet.activitySub")}</p>
                </div>
                <TransactionPanel cosmosWalletAddress={address} usdcBalance={usdc} />
            </section>

            {showDeposit ? (
                <USDCDepositModal
                    isOpen={showDeposit}
                    onClose={() => setShowDeposit(false)}
                    onSuccess={() => {
                        setShowDeposit(false);
                        wallet.refreshBalance();
                    }}
                />
            ) : null}
            {showWithdraw ? <WithdrawalModal isOpen={showWithdraw} onClose={() => setShowWithdraw(false)} onSuccess={() => wallet.refreshBalance()} /> : null}
        </div>
    );
};

export default WalletHome;
