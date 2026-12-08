/**
 * TableModals Component
 *
 * Encapsulates all modals and popups for the table:
 * - Game start countdown
 * - Sit & Go auto-join modal
 * - Sit & Go waiting modal
 * - Transaction popup
 * - Leave table modal
 * - Tournament-winner moment (ui#874), which holds the result modal back until
 *   the deciding hand and the winner have been shown
 */

import React from "react";
import type { ResultDTO } from "@block52/poker-vm-sdk";
import { isTournamentFormat } from "@block52/poker-ui-core/utils/gameFormatUtils";
import { isNullish } from "@block52/ui-sdk/helpers";
import { tournamentIdOf } from "@block52/poker-ui-core/utils/tournamentBlinds";
import GameStartCountdown from "../../common/GameStartCountdown";
import { SitAndGoAutoJoinModal, SitAndGoResultModal } from "../../../modals";
import SitAndGoWaitingModal from "../../SitAndGoWaitingModal";
import TransactionPopup from "../../common/TransactionPopup";
import { LeaveTableModal } from "../../../modals";
import TournamentWinnerMoment from "../../Animations/TournamentWinnerMoment";
import { useTournamentFinishMoment } from "../../../../hooks/game/useTournamentFinishMoment";
import { holdsResultModals } from "@block52/poker-ui-core/utils/tournamentFinish";
import type { RebalanceNotice as RebalanceNoticeState } from "@block52/poker-ui-core/utils/rebalanceNotice";
import { RebalanceNotice } from "../../RebalanceNotice";

export interface TableModalsProps {
    // Game Start Countdown
    showCountdown: boolean;
    gameStartTime: string | null;
    handleCountdownComplete: () => void;
    handleSkipCountdown: () => void;

    // Sit & Go Auto-Join Modal
    gameState: unknown | null;
    gameFormat: string | null | undefined;
    isUserAlreadyPlaying: boolean;
    tableId: string | undefined;
    onAutoJoinSuccess: () => void;
    /** The tournament record's results, on a directed table of a multi-table tournament (it has none of its own). */
    tournamentResults?: ResultDTO[];
    /** How many players that tournament started with. */
    tournamentSize?: number;

    // Sit & Go Waiting Modal
    isSitAndGoWaitingForPlayers: boolean;
    handleLeaveTableClick: () => void;

    // Transaction Popup
    recentTxHash: string | null;
    handleCloseTransactionPopup: () => void;

    // Leave Table Modal
    isLeaveModalOpen: boolean;
    handleLeaveModalClose: () => void;
    handleLeaveTableConfirm: () => Promise<void>;
    handleClaimWinnings: () => Promise<void>;
    /** Buys a busted player back in through the chain register (poker-vm#2809); omitted when the table isn't a rebuy tournament. */
    handleRebuy?: () => Promise<boolean>;
    /** Whether the tournament allows rebuys (reentries > 0); undefined = unknown, the chain decides. */
    rebuysAllowed?: boolean;
    currentPlayerStack: string;
    isInActiveHand: boolean;

    /** Compact notice while this table is waiting on a tournament rebalance (ui#1007). */
    rebalanceNotice?: RebalanceNoticeState;
}

export const TableModals: React.FC<TableModalsProps> = ({
    showCountdown,
    gameStartTime,
    handleCountdownComplete,
    handleSkipCountdown,
    gameState,
    gameFormat,
    isUserAlreadyPlaying,
    tableId,
    onAutoJoinSuccess,
    tournamentResults,
    tournamentSize,
    isSitAndGoWaitingForPlayers,
    recentTxHash,
    handleCloseTransactionPopup,
    isLeaveModalOpen,
    handleLeaveModalClose,
    handleLeaveTableConfirm,
    handleClaimWinnings,
    handleRebuy,
    rebuysAllowed,
    currentPlayerStack,
    isInActiveHand,
    rebalanceNotice
}) => {
    // ui#874: a finish happening live holds the results / busted modal until the
    // deciding hand (and, at the end, the tournament-winner moment) has shown.
    const finishMoment = useTournamentFinishMoment(tournamentResults);
    const holdResults = holdsResultModals(finishMoment.phase);

    return (
        <>
            {/* Game Start Countdown Modal */}
            {showCountdown && gameStartTime && (
                <GameStartCountdown gameStartTime={gameStartTime} onCountdownComplete={handleCountdownComplete} onSkip={handleSkipCountdown} />
            )}

            {/* Sit & Go Auto-Join Modal - Shows for Sit & Go games when user is not playing.
                Never on a directed table of a multi-table tournament: the director seats
                the players, nobody joins mid-event, and a busted player must not be
                offered a seat (they see the result banner instead). */}
            {gameState && gameFormat && isTournamentFormat(gameFormat) && !isUserAlreadyPlaying && tableId && isNullish(tournamentIdOf(gameState)) && (
                <SitAndGoAutoJoinModal tableId={tableId} onJoinSuccess={onAutoJoinSuccess} />
            )}

            {/* Sit & Go Waiting Modal - Shows for Sit & Go games when user is playing but waiting for more players */}
            {isSitAndGoWaitingForPlayers && (
                <SitAndGoWaitingModal
                    tableId={tableId}
                    onLeaveConfirm={handleLeaveTableConfirm}
                    playerStack={currentPlayerStack}
                />
            )}

            {/* Sit & Go Result Modal - Self-gates on the user having a tournament
                result in gameState.results[]. Skips the LeaveTableModal confirm
                step and goes straight to the chain leave: the user has already
                acknowledged the result by clicking "Leave Table", and the
                table is finished — no balance-still-on-table concern.
                block52/ui#371. */}
            {gameFormat && isTournamentFormat(gameFormat) && (
                <SitAndGoResultModal
                    tableId={tableId}
                    onLeave={handleLeaveTableConfirm}
                    onClaim={handleClaimWinnings}
                    onRebuy={handleRebuy}
                    rebuysAllowed={rebuysAllowed}
                    held={holdResults}
                    tournamentResults={tournamentResults}
                    tournamentSize={tournamentSize}
                />
            )}

            {/* Tournament-winner moment (ui#874): winner, prize, winning hand and
                runner-up, held before the results modal. */}
            {finishMoment.phase === "winner" && finishMoment.finish && <TournamentWinnerMoment finish={finishMoment.finish} />}

            {/* Rebalance notice — compact, no backdrop, so Leave and other
                controls stay usable (block52/ui#1007). */}
            <RebalanceNotice notice={rebalanceNotice} />

            {/* Transaction Popup - Bottom Right */}
            <TransactionPopup txHash={recentTxHash} onClose={handleCloseTransactionPopup} />

            {/* Leave Table Modal — cash games only.
                SNG/Tournament players cannot leave an in-play tournament
                (frozen roster; the chain drops LEAVE from legal actions once a
                blind is posted — poker-vm#2343/#2349). Showing this generic
                modal after a bust-out let players wrongly leave, rebuy, and
                re-trigger the waiting modal for everyone (block52/ui#465). SNG
                leave/terminal flows are handled by SitAndGoWaitingModal
                (pre-start un-join) and SitAndGoResultModal (post-finish claim). */}
            {!(gameFormat && isTournamentFormat(gameFormat)) && (
                <LeaveTableModal
                    isOpen={isLeaveModalOpen}
                    onClose={handleLeaveModalClose}
                    onConfirm={handleLeaveTableConfirm}
                    playerStack={currentPlayerStack}
                    isInActiveHand={isInActiveHand}
                />
            )}
        </>
    );
};
