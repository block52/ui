/**
 * AMOUNT HANDLING PATTERN (Cosmos SDK):
 * - Components work with numbers (dollars): e.g., amount = 10 means $10
 * - Hooks convert numbers to USDC microunits: amount * USDC_TO_MICRO
 * - SDK receives microunits as strings: "10000000"
 * - Backend expects USDC microunits (6 decimals), not Wei (18 decimals)
 */
import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ethers } from "ethers";
import { useGameOptions } from "../../hooks/game/useGameOptions";
import { useVacantSeatData } from "../../hooks/game/useVacantSeatData";
import { joinTable } from "../../hooks/playerActions/joinTable";
import { formatUSDCToSimpleDollars, formatForSitAndGo } from "@block52/poker-ui-core/utils/numberUtils";
import { computeSngEntryBreakdown } from "@block52/poker-ui-core/utils/buyInUtils";
import { getCosmosBalance } from "../../utils/cosmosAccountUtils";
import { useNetwork } from "../../context/NetworkContext";
import { colors as _colors, hexToRgba as _hexToRgba } from "../../utils/colorConfig";
import { microToUsdc } from "@block52/poker-ui-core/constants/currency";
import { STORAGE_KEYS } from "../../constants/storageKeys";
import { useGameStateContext } from "../../context/GameStateContext";
import { useLogicalTrack } from "../../context/gameState/LogicalTrackContext";
import { getGameTypeMnemonic } from "@block52/poker-ui-core/utils/gameFormatUtils";
import { sitAndGoJoinTitle } from "../../utils/createGameType";
import { isEmpty, hasElements, isBlank, hasValue } from "@block52/ui-sdk/helpers";
import { formatStartsAt, lateRegistrationEndsAt, lateRegistrationPhase, scheduledSngPhase, tournamentStartRule, waitsForStartTime } from "../../utils/scheduledSng";
import { GameFormat, GameVariant } from "@block52/poker-vm-sdk";
import card from "./SitAndGoJoinCard.module.css";

import type { SitAndGoAutoJoinModalProps } from "./types";

const SitAndGoAutoJoinModal: React.FC<SitAndGoAutoJoinModalProps> = ({ tableId, onJoinSuccess }) => {
    const [accountBalance, setAccountBalance] = useState<string>("0");
    const [isBalanceLoading, setIsBalanceLoading] = useState<boolean>(true);
    const [buyInError, setBuyInError] = useState("");
    const [hasJoined, setHasJoined] = useState(false);
    const [isJoining, setIsJoining] = useState(false);
    // ui#837: the entry prompt must never trap a player who can't (or won't)
    // join - late after registration closed, or short on funds - so they can
    // dismiss it and spectate the table underneath.
    const [isDismissed, setIsDismissed] = useState(false);
    const navigate = useNavigate();
    const { currentNetwork } = useNetwork();

    // Get game options
    const { gameOptions } = useGameOptions();
    const { emptySeatIndexes, isUserAlreadyPlaying } = useVacantSeatData();

    // Get the game state context to force refresh after joining
    const { subscribeToTable, gameState, gameFormat, gameVariant } = useGameStateContext();
    const logicalTrack = useLogicalTrack();

    // Scheduled start (poker-vm#2680): say when it starts, and refuse a seat at
    // a cancelled table (the chain refuses the join too).
    const scheduledPhase = scheduledSngPhase({
        scheduledStartTime: gameOptions?.scheduledStartTime,
        minPlayers: gameOptions?.minPlayers ?? 2,
        registered: gameState?.players?.length ?? 0,
        nowMs: Date.now()
    });
    const isCancelled = scheduledPhase === "cancelled";

    // Late registration (poker-vm#2731): a started tournament may still take
    // new players for its first few blind levels; once that window shuts the
    // chain refuses the join, so the seat button is disabled too.
    const lateRegPhase = lateRegistrationPhase(gameState, Date.now());
    const lateRegEndsAt = gameState ? lateRegistrationEndsAt(gameState.gameOptions) : undefined;
    const isRegistrationClosed = isCancelled || lateRegPhase === "closed";

    // Get Cosmos address once
    const publicKey = useMemo(() => localStorage.getItem(STORAGE_KEYS.cosmosAddress) || undefined, []);

    // Calculate formatted values
    const { maxBuyInFormatted, balanceFormatted, smallBlindFormatted, bigBlindFormatted, startingStackFormatted, entryFeeFormatted } = useMemo(() => {
        if (!gameOptions) {
            return {
                maxBuyInFormatted: "0",
                balanceFormatted: 0,
                smallBlindFormatted: "0",
                bigBlindFormatted: "0",
                startingStackFormatted: "0",
                entryFeeFormatted: "0.00"
            };
        }

        // Check if we have valid gameOptions first
        if (!gameOptions.maxBuyIn) {
            return {
                maxBuyInFormatted: "0.00",
                balanceFormatted: 0,
                smallBlindFormatted: "0.00",
                bigBlindFormatted: "0.00",
                startingStackFormatted: "0",
                entryFeeFormatted: "0.00"
            };
        }

        // Use actual values from gameOptions (Cosmos USDC microunits - 6 decimals)
        const maxBuyInMicrounits = gameOptions.maxBuyIn;
        // Format USDC microunits to dollars
        const maxFormatted = maxBuyInMicrounits === "1" ? "1.00" : formatUSDCToSimpleDollars(maxBuyInMicrounits);

        // Balance is stored as USDC microunits (6 decimals)
        const balance = accountBalance ? parseFloat(ethers.formatUnits(accountBalance, 6)) : 0;

        // For SNG, blinds are stored as chip counts (not microunits)
        // Format them with commas for display
        const smallBlind = gameOptions.smallBlind
            ? formatForSitAndGo(Number(gameOptions.smallBlind))
            : "0";
        const bigBlind = gameOptions.bigBlind
            ? formatForSitAndGo(Number(gameOptions.bigBlind))
            : "0";

        // Starting stack is in chips - format as whole number with commas
        const startingStack = gameOptions.startingStack
            ? formatForSitAndGo(Number(gameOptions.startingStack))
            : "0";

        // Entry fee is USDC microunits (like the buy-in); "0"/absent = no fee
        const entryFee = gameOptions.entryFee && gameOptions.entryFee !== "0"
            ? formatUSDCToSimpleDollars(gameOptions.entryFee)
            : "0.00";

        return {
            maxBuyInFormatted: maxFormatted,
            balanceFormatted: balance,
            smallBlindFormatted: smallBlind,
            bigBlindFormatted: bigBlind,
            startingStackFormatted: startingStack,
            entryFeeFormatted: entryFee
        };
    }, [gameOptions, accountBalance]);

    // Protocol-fee breakdown (poker-vm#2592). The fee is skimmed OUT OF the
    // buy-in, so the prize-pool portion is buyIn - protocolCut. When no protocol
    // fee is configured (bps absent/0) the breakdown is hidden and behaviour is
    // unchanged. Computed in micro-USDC bigint via the shared, tested util.
    const feeBreakdown = useMemo(() => {
        const buyIn = gameOptions?.maxBuyIn;
        const entryFee = gameOptions?.entryFee;
        // protocolFeeBps is optional and not surfaced by useGameOptions' Required<>
        // mapping — read it from the raw DTO (single source: the chain).
        const protocolFeeBps = gameState?.gameOptions?.protocolFeeBps;
        const breakdown = computeSngEntryBreakdown(buyIn, entryFee, protocolFeeBps);

        return {
            show: breakdown.hasProtocolFee,
            prizePoolPortionFormatted: formatUSDCToSimpleDollars(breakdown.prizePoolPortion),
            protocolCutFormatted: formatUSDCToSimpleDollars(breakdown.protocolCut),
            ownerFeeFormatted: formatUSDCToSimpleDollars(breakdown.ownerFee),
            totalFormatted: formatUSDCToSimpleDollars(breakdown.total)
        };
    }, [gameOptions?.maxBuyIn, gameOptions?.entryFee, gameState?.gameOptions?.protocolFeeBps]);

    // Fetch balance on mount
    useEffect(() => {
        const fetchBalance = async () => {
            try {
                setIsBalanceLoading(true);

                if (!publicKey) {
                    setBuyInError("No Block52 wallet address available");
                    setIsBalanceLoading(false);
                    return;
                }

                const balance = await getCosmosBalance(currentNetwork, "usdc");
                setAccountBalance(balance);
            } catch (err) {
                console.error("Error fetching Cosmos balance:", err);
                setBuyInError("Failed to fetch balance");
            } finally {
                setIsBalanceLoading(false);
            }
        };

        fetchBalance();
    }, [publicKey]);

    // Handle auto-join
    const handleTakeSeat = useCallback(async () => {
        if (!publicKey || !tableId || isUserAlreadyPlaying || hasJoined) return;

        // Check if there are empty seats
        if (isEmpty(emptySeatIndexes)) {
            setBuyInError("No empty seats available");
            return;
        }

        // Check balance
        const maxBuyInNumber = parseFloat(maxBuyInFormatted);
        if (balanceFormatted < maxBuyInNumber) {
            setBuyInError(`Insufficient balance. Need $${maxBuyInFormatted}`);
            return;
        }

        setBuyInError("");

        try {
            // Check if we have valid gameOptions
            if (!gameOptions || !gameOptions.maxBuyIn) {
                setBuyInError("Game options not available");
                return;
            }

            setIsJoining(true);

            // Convert the fixed SNG buy-in from USDC microunits to a dollar
            // string — joinTable converts back to microunits internally.
            const buyInAmountInDollars = microToUsdc(gameOptions.maxBuyIn);

            // Route the join through joinTable, which draws the seat at random
            // from the empty seats (ui#969) and redraws if another join takes
            // it first. Never seat 0: the SNG engine mis-seats it (ui#440).
            await joinTable(
                tableId,
                {
                    amount: String(buyInAmountInDollars),
                    format: gameFormat,
                    gameState: logicalTrack.get()
                },
                currentNetwork
            );


            // Mark as joined and notify parent
            setHasJoined(true);

            // Store buy-in info in localStorage for the table component
            localStorage.setItem(STORAGE_KEYS.buyInAmount, maxBuyInFormatted);
            localStorage.setItem(STORAGE_KEYS.waitForBigBlind, JSON.stringify(false));

            // Force a re-subscription to get the latest state
            subscribeToTable(tableId);

            // Small delay to allow backend to process and state to update
            setTimeout(() => {
                onJoinSuccess();

                // COMMENTED OUT: Fallback refresh after 3 seconds
                // This was causing unwanted page refreshes even when join was successful
                // setTimeout(() => {
                //     // Check if we have players in the game state
                //     if (!gameState?.players || gameState.players.length === 0) {
                //         window.location.reload();
                //     }
                // }, 3000);
            }, 1500);
        } catch (error) {
            console.error("❌ Failed to join Sit & Go:", error);
            setBuyInError(error instanceof Error ? error.message : "Failed to join table");
        } finally {
            setIsJoining(false);
        }
    }, [publicKey, tableId, isUserAlreadyPlaying, hasJoined, emptySeatIndexes, maxBuyInFormatted, balanceFormatted, gameOptions, currentNetwork, subscribeToTable, onJoinSuccess, gameFormat, logicalTrack]);

    // Spectate: close the prompt and keep watching the table underneath.
    const handleSpectate = useCallback(() => {
        if (!isJoining) setIsDismissed(true);
    }, [isJoining]);
    // Return to Lobby: same route as the table header's Lobby button.
    const handleReturnToLobby = useCallback(() => {
        if (!isJoining) navigate("/");
    }, [isJoining, navigate]);
    // Escape = Spectate (ignored while a join is in flight).
    useEffect(() => {
        if (isUserAlreadyPlaying || hasJoined || isDismissed) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") handleSpectate(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isUserAlreadyPlaying, hasJoined, isDismissed, handleSpectate]);

    // Don't show modal if user is already playing, has joined, or chose to spectate
    if (isUserAlreadyPlaying || hasJoined || isDismissed) {
        return null;
    }

    // Whole dollars without cents (Dan: $10, not $10.00).
    const money = (dollars: string): string => (dollars.endsWith(".00") ? dollars.slice(0, -3) : dollars);
    const playerCountLabel = getGameTypeMnemonic(gameOptions?.maxPlayers);
    const joinTitle = sitAndGoJoinTitle(gameOptions?.scheduledStartTime);
    // A scheduled sit-and-go is a Tournament here too (ui#934), like its title.
    const formatName = gameFormat === GameFormat.TOURNAMENT || joinTitle === "Tournament" ? "Tournament" : "Sit & Go";
    const formatLabel = `${formatName} · ${gameVariant === GameVariant.OMAHA ? "Omaha" : "Hold'em"} · ${playerCountLabel}`;
    const maxPlayers = gameOptions?.maxPlayers ?? 0;
    const seatsTaken = Math.max(0, maxPlayers - emptySeatIndexes.length);
    const isFull = isEmpty(emptySeatIndexes);
    // A full table says so first: funds only matter when there is a seat to take.
    const isShort = !isFull && !isBalanceLoading && balanceFormatted < parseFloat(maxBuyInFormatted);
    const isTakeDisabled = isRegistrationClosed || isJoining || isBalanceLoading || isShort || isFull;
    // Only the fee line players need: what reaches the prize pool and what is taken.
    const feeLine = feeBreakdown.show
        ? `$${money(feeBreakdown.prizePoolPortionFormatted)} to the prize pool · $${money(feeBreakdown.protocolCutFormatted)} fee${feeBreakdown.ownerFeeFormatted !== "0.00" ? ` · $${money(feeBreakdown.ownerFeeFormatted)} host fee` : ""}`
        : entryFeeFormatted !== "0.00"
          ? `+ $${money(entryFeeFormatted)} entry fee`
          : "";
    const takeLabel = isJoining
        ? "Taking your seat…"
        : isBalanceLoading
          ? "Loading…"
          : isFull
            ? "Table full"
            : isShort
              ? `Not enough funds · you have $${money(balanceFormatted.toFixed(2))}`
              : `Take my seat · $${money(feeBreakdown.show ? feeBreakdown.totalFormatted : maxBuyInFormatted)}`;

    return (
        <div className={card.backdrop} role="dialog" aria-modal="true" aria-label={joinTitle}>
            <div className={card.card}>
                <div className={card.inner}>
                    <div className={card.eyebrow}>
                        <span className={card.beat} aria-hidden="true" />
                        {formatLabel}
                    </div>
                    <div className={card.buyIn}>${money(maxBuyInFormatted)}</div>
                    <div className={card.buyInLabel}>Buy-in</div>

                    <div className={card.tiles}>
                        <div className={card.tile}>
                            <div className={card.tileLabel}>Stack</div>
                            <div className={card.tileValue}>{startingStackFormatted}</div>
                        </div>
                        <div className={card.tile}>
                            <div className={card.tileLabel}>Blinds</div>
                            <div className={card.tileValue}>
                                {smallBlindFormatted}/{bigBlindFormatted}
                            </div>
                        </div>
                        <div className={card.tile} data-testid="sng-players">
                            <div className={card.tileLabel}>Players</div>
                            <div className={card.tileValue}>
                                {seatsTaken}/{maxPlayers}
                            </div>
                            <div className={card.seats} aria-hidden="true">
                                {Array.from({ length: maxPlayers }, (_, i) => (
                                    <span key={i} className={`${card.seat} ${i < seatsTaken ? card.seatTaken : ""}`} />
                                ))}
                            </div>
                        </div>
                    </div>

                    {feeLine && (
                        <div className={card.fees} data-testid="sng-fee-breakdown">
                            {feeLine}
                        </div>
                    )}

                    {isCancelled ? (
                        <p className={`${card.status} ${card.statusBad}`} data-testid="scheduled-cancelled">
                            Cancelled: not enough players registered by the start time.
                        </p>
                    ) : lateRegPhase === "closed" ? (
                        <p className={`${card.status} ${card.statusBad}`} data-testid="late-registration-closed">
                            Registration has closed: the tournament is under way.
                        </p>
                    ) : lateRegPhase === "open" ? (
                        <p className={`${card.status} ${card.statusGood}`} data-testid="late-registration-open">
                            Late registration open{hasValue(lateRegEndsAt) ? ` until ${formatStartsAt(lateRegEndsAt)}` : ""}
                        </p>
                    ) : (
                        scheduledPhase !== "unscheduled" &&
                        hasValue(gameOptions?.scheduledStartTime) && (
                            <p className={`${card.status} ${card.statusInfo}`} data-testid="scheduled-start-info">
                                Starts {formatStartsAt(gameOptions.scheduledStartTime)} with at least {gameOptions.minPlayers} players
                                {waitsForStartTime(gameOptions) ? "" : ", or earlier when full"}
                            </p>
                        )
                    )}

                    {buyInError && !isShort && <div className={card.error}>{buyInError}</div>}

                    <button
                        type="button"
                        onClick={handleTakeSeat}
                        disabled={isTakeDisabled}
                        data-testid="sng-take-seat"
                        className={`${card.take} ${isShort ? card.takeShort : ""}`}
                    >
                        {isJoining && <span className={card.spinner} aria-hidden="true" />}
                        {takeLabel}
                    </button>

                    <p className={card.note} data-testid="sng-start-rule">
                        {tournamentStartRule(gameOptions)}
                    </p>

                    {/* ui#837: always available so a late or underfunded player is never trapped by the card. */}
                    <div className={card.links}>
                        <button type="button" onClick={handleSpectate} disabled={isJoining} data-testid="sng-spectate" className={card.link}>
                            Watch
                        </button>
                        <button type="button" onClick={handleReturnToLobby} disabled={isJoining} data-testid="sng-return-to-lobby" className={card.link}>
                            Lobby
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SitAndGoAutoJoinModal;
