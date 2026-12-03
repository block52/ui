/**
 * MobileTableHeader Component
 *
 * Portrait-phone replacement for TableHeader: a single 44px row (table name,
 * USDC balance, hamburger) plus a text-only status strip (blinds, hand number,
 * next to act). Everything else — network selector, share/copy/QR, wallet
 * address, avatar, hand history, settings, top-up, table style, seat orientation,
 * leave table —
 * lives in the hamburger drawer, each row a ≥44px tap target. Leave Table sits
 * at the bottom of the drawer styled as destructive, never as a bare tap
 * target next to the play surface.
 */

import React, { useState } from "react";
import { TABLE_STYLE_LABELS, TableStyle } from "../../../../utils/tableStyle";
import { FaBars, FaCopy, FaQrcode, FaRedo, FaShare, FaTimes } from "react-icons/fa";
import { IoSettingsOutline } from "react-icons/io5";
import { LuHistory } from "react-icons/lu";
import { RxExit } from "react-icons/rx";
import { QRCodeSVG } from "qrcode.react";
import { Modal } from "../../../common/Modal";
import { NetworkSelector } from "../../../NetworkSelector";
import { ProfileAvatarButton } from "../../../profile";
import { TopUpModal } from "../../../modals";
import { formatGameFormatDisplay, isTournamentFormat } from "@block52/poker-ui-core/utils/gameFormatUtils";
import { displayGameFormat } from "../../../../utils/createGameType";
import { buildHandShareUrl, buildShareOnXUrl } from "../../../../utils/handReplay";
import { GameFormat, GameOptionsDTO, LegalActionDTO, NonPlayerActionType, PlayerDTO } from "@block52/poker-vm-sdk";
import { useBlindLevel } from "../../../../hooks/game/useBlindLevel";
import { useTableTopUp } from "../../../../hooks/game/useTableTopUp";
import { useGameSettings } from "../../../../context/GameSettingsContext";
import { useSitOutIntent } from "../../../../context/SitOutIntentContext";
import type { NetworkEndpoints } from "../../../../context/NetworkContext";
import { formatBlindCountdown } from "./TableHeader";
import type { TablePanelTab } from "./TablePanel";
import styles from "./TableHeader.module.css";
import { ProvablyFairBadge } from "../../ProvablyFair/ProvablyFairBadge";
import { hasValue, isNullish } from "@block52/ui-sdk/helpers";
import { useTableHeaderSlot } from "../../../../context/TableHeaderSlotContext";
import { useTableStyle } from "../../../../context/TableStyleContext";
import { usesFlagshipLayout } from "../../../../utils/tableStyle";
import { useLanguage } from "../../../../i18n/useLanguage";
import { tableTitle } from "../../../../utils/tableTitle";
import { tableUrl } from "@block52/poker-ui-core/utils/tableUrl";
import BlindsButton from "../../BlindsButton";
import { playersLabel, type TournamentRunners } from "@block52/poker-ui-core/utils/tournamentResult";

export type TableStyleOption = TableStyle;


export interface MobileTableHeaderProps {
    tableId: string;
    tableName?: string;
    /** Table radio button, shown beside the provably fair shield (block52-club#46). */
    radioSlot?: React.ReactNode;
    currentNetwork: NetworkEndpoints;

    // Game data
    gameFormat: GameFormat | null;
    gameOptions: GameOptionsDTO | null;
    tableActivePlayers: PlayerDTO[];
    /** Runners left out of the field, on a multi-table tournament table (replaces the seat count). */
    runners?: TournamentRunners;

    // Wallet data
    publicKey: string | null;
    formattedAddress: string;
    isBalanceLoading: boolean;
    balanceFormatted: string;

    // Status strip data
    formattedValues: {
        smallBlindFormatted: string;
        bigBlindFormatted: string;
        isTournamentStyle: boolean;
    };
    handNumber: number;
    nextToAct: number;

    // Current user state
    currentPlayerData: PlayerDTO | null;
    isCurrentUserSeated: boolean;
    legalActions: LegalActionDTO[];
    currentStack: string;
    minBuyIn: string;
    maxBuyIn: string;
    walletBalance: string;

    // Table style (the fixed bottom-left selector is hidden on mobile)
    tableStyle: TableStyle;
    onCycleTableStyle: () => void;

    // Opens the History / Settings panel, which is hidden on phones until asked for
    onOpenPanel: (tab: TablePanelTab) => void;

    // Handlers
    handleLobbyClick: () => void;
    handleCopyTableLink: () => void;
    /** Opens the latest completed hand's replay in a new tab (ui#816); absent in replay mode. */
    handleOpenReplay?: () => void;
    replayHand?: number | null;
    fetchAccountBalance: () => void;
    copyToClipboard: (text: string) => void;
    handleLeaveTableClick: () => void;
    handleShareHand: () => void;
}


/** Shared row styling: every drawer item is a ≥44px tap target. */
const menuRowClass =
    "w-full min-h-[44px] flex items-center gap-3 px-4 text-sm text-left text-white transition-colors duration-150 hover:bg-white/10";

export const MobileTableHeader: React.FC<MobileTableHeaderProps> = ({
    tableId,
    tableName,
    radioSlot,
    currentNetwork,
    gameFormat,
    gameOptions,
    tableActivePlayers,
    runners,
    publicKey,
    formattedAddress,
    isBalanceLoading,
    balanceFormatted,
    formattedValues,
    handNumber,
    nextToAct,
    currentPlayerData,
    isCurrentUserSeated,
    legalActions,
    currentStack,
    minBuyIn,
    maxBuyIn,
    walletBalance,
    tableStyle,
    onCycleTableStyle,
    onOpenPanel,
    handleLobbyClick,
    handleCopyTableLink,
    handleOpenReplay,
    replayHand = null,
    fetchAccountBalance,
    copyToClipboard,
    handleLeaveTableClick,
    handleShareHand
}) => {
    const { t } = useLanguage();
    const blindLevel = useBlindLevel();
    const [menuOpen, setMenuOpen] = useState(false);
    const headerSlot = useTableHeaderSlot();
    const flagship = usesFlagshipLayout(useTableStyle());
    const [showQR, setShowQR] = useState(false);
    const [showTopUp, setShowTopUp] = useState(false);
    const shareUrl = `${window.location.origin}${tableUrl(tableId)}`;

    const isSNG = hasValue(gameFormat) && isTournamentFormat(gameFormat);
    const canTopUp = legalActions.some(a => a.action === NonPlayerActionType.TOP_UP);
    const showTopUpEntry = isCurrentUserSeated && !isSNG;
    const { topUp } = useTableTopUp(tableId, currentNetwork);

    // Same gating as TableHeader: no Leave for SNG (roster frozen once play
    // starts, poker-vm#2343; SNG leave/claim lives in the SNG modals, ui#465).
    const showLeaveTable = !!currentPlayerData && !isSNG;
    // Seat orientation is a view preference, read straight from settings rather
    // than drilled through props — the drawer is its only mobile home (#684).
    const { seatAtBottom, toggleSeatAtBottom } = useGameSettings();
    // Sit-out lives here on phones rather than pinned over the felt (#684).
    const { nextHandChecked, toggleNextHand, nextBbQueued, toggleNextBb, canSitOut } = useSitOutIntent();
    const isTableFull = !!gameOptions?.maxPlayers && tableActivePlayers.length >= gameOptions.maxPlayers;

    const closeMenuAnd = (action: () => void) => () => {
        setMenuOpen(false);
        action();
    };

    return (
        <div className="flex-shrink-0">
            {/* Single 44px row: table name · balance · hamburger.
                viewport-fit=cover extends the page under the Dynamic Island and,
                in landscape, under the notch on one side — the safe-area paddings
                keep the row's content clear of both. */}
            <div
                data-part="header"
                className={`w-full min-h-[44px] flex items-center justify-between pl-3 relative z-[100] border-b-2 ${styles.headerRoot}`}
                style={{
                    paddingTop: "env(safe-area-inset-top)",
                    paddingLeft: "calc(env(safe-area-inset-left) + 12px)",
                    paddingRight: "env(safe-area-inset-right)"
                }}
            >
                <button
                    data-part="header-title"
                    className="text-white text-sm font-bold cursor-pointer truncate min-w-0 flex-1 min-h-[44px] text-left"
                    onClick={handleLobbyClick}
                >
                    {tableTitle(tableId, tableName)}
                </button>
                <div className="flex items-center flex-shrink-0" data-part="header-actions">
                    {/* Balance — money on the table, wanted at a glance; tap to refresh */}
                    <button
                        data-part="header-balance"
                        onClick={fetchAccountBalance}
                        disabled={isBalanceLoading}
                        className="min-h-[44px] flex items-center px-2 disabled:opacity-50"
                        title="Refresh balance"
                    >
                        {isBalanceLoading ? (
                            <span className="text-xs text-gray-300">{t("table.loading")}</span>
                        ) : (
                            <span className="text-white font-medium text-xs whitespace-nowrap">
                                ${balanceFormatted}
                                <span className="text-[9px] ml-1 text-gray-400">USDC</span>
                            </span>
                        )}
                    </button>
                    <button
                        data-part="header-menu"
                        onClick={() => setMenuOpen(true)}
                        className="w-11 h-11 flex items-center justify-center text-white hover:opacity-80"
                        title="Menu"
                        aria-label="Open menu"
                    >
                        <FaBars size={18} />
                    </button>
                </div>
            </div>

            {/* Status strip — text only, no controls. No action count on mobile. */}
            <div
                data-part="header-status"
                className={`w-full flex items-center justify-center gap-3 px-2 h-[22px] sub-header z-[1] ${styles.subHeaderRoot}`}
                style={{ paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}
            >
                <span className={`text-[11px] font-semibold whitespace-nowrap ${styles.secondaryText}`}>
                    {blindLevel.isActive ? (
                        // Tapping the blinds opens the blind schedule (ui#794).
                        <BlindsButton className="whitespace-nowrap underline decoration-dotted underline-offset-2">
                            {hasValue(blindLevel.level) && `L${blindLevel.level + 1} `}
                            {blindLevel.currentBlindsFormatted}
                            {blindLevel.hasTimer && (
                                <>
                                    {" ("}
                                    <span className={blindLevel.secondsRemaining < 0 ? "text-red-500" : "text-yellow-300"}>
                                        {formatBlindCountdown(blindLevel.secondsRemaining)}
                                    </span>
                                    {")"}
                                </>
                            )}
                        </BlindsButton>
                    ) : (
                        `$${formattedValues.smallBlindFormatted} / $${formattedValues.bigBlindFormatted}`
                    )}
                </span>
                <span className={`text-[11px] font-semibold whitespace-nowrap ${styles.secondaryText}`}>Hand #{handNumber}</span>
                <ProvablyFairBadge tableId={tableId} handNumber={handNumber} tableName={tableName} compact />
                {radioSlot}
                <span className={`text-[11px] font-semibold whitespace-nowrap ${styles.secondaryText}`}>Next: Seat {nextToAct}</span>
            </div>

            {/* Header slot (ui#55): the multi-tabling pill bar gets its own slim
                row on phones — the status strip above is too short for it. */}
            {headerSlot && (
                <div
                    data-part="header-tables"
                    className={`w-full flex items-center justify-center px-2 py-1 ${styles.subHeaderRoot}`}
                    style={{ paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}
                >
                    {headerSlot}
                </div>
            )}

            {/* Hamburger drawer */}
            {menuOpen && (
                <>
                    <div className="fixed inset-0 z-[1999] bg-black/60" onClick={() => setMenuOpen(false)} />
                    <div
                        data-part="menu-drawer"
                        className={`fixed top-0 right-0 bottom-0 z-[2000] w-[290px] max-w-[85vw] flex flex-col overflow-y-auto border-l-2 ${styles.headerRoot}`}
                        style={{
                            // Leave Table (the drawer's last row) must clear the home
                            // indicator; the top row must clear the Dynamic Island.
                            paddingTop: "env(safe-area-inset-top)",
                            paddingBottom: "env(safe-area-inset-bottom)",
                            paddingRight: "env(safe-area-inset-right)"
                        }}
                    >
                        <div className="flex items-center justify-between pl-4 min-h-[44px] border-b border-white/10">
                            <span className="text-white text-sm font-bold">{t("table.menu")}</span>
                            <button
                                onClick={() => setMenuOpen(false)}
                                className="w-11 h-11 flex items-center justify-center text-white hover:opacity-80"
                                aria-label="Close menu"
                            >
                                <FaTimes size={16} />
                            </button>
                        </div>

                        {/* Flagship: the status strip is hidden, so the hand and whose turn live here */}
                        {flagship && (
                            <div className="px-4 py-2 border-b border-white/10 flex items-center gap-3" data-part="menu-hand">
                                <span className={`text-xs font-semibold ${styles.secondaryText}`}>Hand #{handNumber}</span>
                                <span className={`text-xs ${styles.secondaryText}`}>Next: Seat {nextToAct}</span>
                            </div>
                        )}

                        {/* Game info (read-only) */}
                        {gameOptions && (
                            <div className="px-4 py-2 border-b border-white/10">
                                <span className={`text-xs font-semibold ${styles.brandText}`}>
                                    {gameFormat ? `${displayGameFormat(gameFormat, gameOptions.scheduledStartTime, formatGameFormatDisplay)} • ` : ""}
                                    Texas Hold'em
                                    <span className={`ml-1 ${styles.secondaryText}`}>
                                        {runners ? `(${playersLabel(tableActivePlayers.length, gameOptions.maxPlayers, runners)})` : t("felt.playerCount", { current: tableActivePlayers.length, max: gameOptions.maxPlayers })}
                                    </span>
                                </span>
                            </div>
                        )}

                        {/* Network */}
                        <div className="px-4 py-2 flex items-center gap-3 border-b border-white/10">
                            <span className="text-xs text-gray-400">{t("table.network")}</span>
                            <NetworkSelector />
                        </div>

                        {/* Wallet address (tap to copy) + avatar */}
                        <button className={menuRowClass} onClick={() => copyToClipboard(publicKey || "")} title="Copy full address">
                            <FaCopy size={14} className={styles.brandText} />
                            <span className={`font-mono text-xs truncate ${styles.brandText}`}>{formattedAddress}</span>
                        </button>
                        <div className={`${menuRowClass} cursor-default`}>
                            <ProfileAvatarButton title="Open avatar picker" className="min-w-[44px] min-h-[44px] flex items-center justify-center" />
                            <span>{t("table.avatar")}</span>
                        </div>

                        {/* Sharing */}
                        <button className={menuRowClass} onClick={closeMenuAnd(handleCopyTableLink)}>
                            <FaCopy size={14} />
                            <span>{t("table.copyLink")}</span>
                        </button>
                        <button className={menuRowClass} onClick={closeMenuAnd(() => setShowQR(true))}>
                            <FaQrcode size={14} />
                            <span>{t("table.shareQr")}</span>
                        </button>
                        {handleOpenReplay && (
                            <button className={menuRowClass} onClick={closeMenuAnd(handleOpenReplay)} disabled={isNullish(replayHand)} data-testid="open-replay">
                                <FaRedo size={14} />
                                <span>{isNullish(replayHand) ? "Replay (no completed hand yet)" : `Replay hand #${replayHand}`}</span>
                            </button>
                        )}
                        <button className={menuRowClass} onClick={closeMenuAnd(handleShareHand)}>
                            <FaShare size={14} />
                            <span>{t("table.shareHand")}</span>
                        </button>
                        <a
                            href={buildShareOnXUrl(buildHandShareUrl(window.location.origin, tableId, handNumber))}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={menuRowClass}
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                            </svg>
                            <span>{t("table.shareX")}</span>
                        </a>

                        {/* History / Settings panel. On phones the floating panel would
                            cover the felt, so it stays closed until opened here and
                            carries its own close button (ui#752 follow-up). */}
                        <button className={menuRowClass} onClick={closeMenuAnd(() => onOpenPanel("history"))}>
                            <LuHistory size={16} />
                            <span>{t("table.handHistory")}</span>
                        </button>
                        <button className={menuRowClass} onClick={closeMenuAnd(() => onOpenPanel("settings"))}>
                            <IoSettingsOutline size={16} />
                            <span>{t("panel.settings")}</span>
                        </button>

                        {/* Top-up — disabled while in the current hand, same rule as the
                            desktop button (#597): enablement comes from the TOP_UP legal action. */}
                        {showTopUpEntry && (
                            <button
                                className={`${menuRowClass} ${canTopUp ? "" : "opacity-50 cursor-not-allowed"}`}
                                onClick={canTopUp ? closeMenuAnd(() => setShowTopUp(true)) : undefined}
                                title={canTopUp ? "Add chips for the next hand" : "You can top up between hands — not while you're in the current hand."}
                            >
                                <span>💰</span>
                                <span>{t("table.topUp")}</span>
                            </button>
                        )}

                        {/* Table style — replaces the fixed bottom-left selector on mobile */}
                        <button className={`${menuRowClass} table-style-menu-row`} onClick={onCycleTableStyle}>
                            <span className="text-xs text-gray-400">{t("table.style")}</span>
                            <span>{TABLE_STYLE_LABELS[tableStyle]}</span>
                        </button>

                        {/* Seat orientation (#392). A persisted VIEW preference — it
                            rotates the table so the local seat renders at the bottom,
                            it does not seat anyone. So it belongs here whether or not
                            the player is seated, and it is useful mainly once they
                            are. It used to be a full-width button pinned below the
                            felt while spectating (#684). */}
                        <button
                            className={menuRowClass}
                            onClick={toggleSeatAtBottom}
                            role="switch"
                            aria-checked={seatAtBottom}
                        >
                            <span className="text-xs text-gray-400">{t("table.seat")}</span>
                            <span className={seatAtBottom ? "text-amber-300" : undefined}>
                                {seatAtBottom ? "✓ " : ""}Seat me at 6 o&apos;clock
                            </span>
                        </button>

                        {/* Sit-out intents (#684). Queued conditions, not immediate
                            actions: "next hand" fires at the next hand boundary,
                            "next big blind" holds you in until the BB comes round
                            again. Both may be ticked (#763). Shown whenever the
                            engine allows sitting out. */}
                        {canSitOut && (
                            <>
                                <button className={menuRowClass} onClick={toggleNextHand} role="switch" aria-checked={nextHandChecked}>
                                    <span className="text-xs text-gray-400">{t("table.sitOut")}</span>
                                    <span className={nextHandChecked ? "text-amber-300" : undefined}>
                                        {nextHandChecked ? "☑ " : "☐ "}{t("table.nextHand")}
                                    </span>
                                </button>
                                <button className={menuRowClass} onClick={toggleNextBb} role="switch" aria-checked={nextBbQueued}>
                                    <span className="text-xs text-gray-400">{t("table.sitOut")}</span>
                                    <span className={nextBbQueued ? "text-amber-300" : undefined}>
                                        {nextBbQueued ? "☑ " : "☐ "}{t("table.nextBigBlind")}
                                    </span>
                                </button>
                            </>
                        )}

                        {/* Spectating hint. Non-interactive: the only way to sit is
                            tapping an open seat, and this is what tells a first-time
                            player that (#684). */}
                        {!isCurrentUserSeated && (
                            <div className={`${menuRowClass} cursor-default hover:bg-transparent`}>
                                <span className="animate-pulse w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                                <span className="text-blue-300 text-xs">
                                    {isTableFull ? t("table.spectatingFull") : t("table.spectatingTap")}
                                </span>
                            </div>
                        )}

                        <div className="flex-1" />

                        {/* Destructive action, isolated at the bottom of the menu */}
                        {showLeaveTable && (
                            <button
                                className={`${menuRowClass} border-t border-white/10 text-red-400 hover:bg-red-500/10 ${styles.leaveTableButton}`}
                                onClick={closeMenuAnd(handleLeaveTableClick)}
                            >
                                <RxExit size={16} />
                                <span className="font-semibold">{t("table.leave")}</span>
                            </button>
                        )}
                    </div>
                </>
            )}

            {/* QR Code Modal */}
            <Modal
                isOpen={showQR}
                onClose={() => setShowQR(false)}
                title={t("table.scanToJoin")}
                titleIcon={<FaQrcode size={16} />}
                widthClass="w-80"
                patternId="hexagons-qr-mobile"
                scrollable={false}
            >
                <div className="flex flex-col items-center gap-4">
                    <div className="bg-white p-4 rounded-xl">
                        <QRCodeSVG value={shareUrl} size={240} />
                    </div>
                    <button
                        onClick={() => setShowQR(false)}
                        className="w-full py-2 rounded-lg bg-gray-700 text-white text-sm font-semibold hover:bg-gray-600 transition-colors"
                    >
                        {t("table.close")}
                    </button>
                </div>
            </Modal>

            {/* Top-Up Modal — rendered outside the drawer so it survives the drawer closing */}
            {showTopUp && (
                <TopUpModal
                    tableId={tableId}
                    currentStack={currentStack}
                    minBuyIn={minBuyIn}
                    maxBuyIn={maxBuyIn}
                    walletBalance={walletBalance}
                    onClose={() => setShowTopUp(false)}
                    onTopUp={async (amount: string) => {
                        await topUp(amount);
                        setShowTopUp(false);
                    }}
                />
            )}
        </div>
    );
};
