import React, { useCallback, useEffect, useState } from "react";
import { formatLateRegistration, formatStartsAt, scheduledSngPhase, type ScheduledSngPhase } from "../utils/scheduledSng";
import { truncateMiddle } from "@block52/poker-ui-core/utils/stringUtils";
import { useFindGames, GameWithFormat, treasuryAddress } from "../hooks/game/useFindGames";
import { useDeleteGame } from "../hooks/game/useDeleteGame";
import { useForceCloseGame } from "../hooks/game/useForceCloseGame";
import useCosmosWallet from "../hooks/wallet/useCosmosWallet";
import { formatMicroAsUsdc } from "@block52/poker-ui-core/constants/currency";
import { computeSngEntryBreakdown } from "@block52/poker-ui-core/utils/buyInUtils";
import { sortTablesByAvailableSeats } from "@block52/poker-ui-core/utils/tableSortingUtils";
import { isCashFormat, isTournamentFormat, formatGameFormatDisplay, formatTableGameDisplay, toGameVariant } from "@block52/poker-ui-core/utils/gameFormatUtils";
import { displayGameFormat } from "../utils/createGameType";
import DeleteTableModal from "./modals/DeleteTableModal";
import ForceCloseTableModal from "./modals/ForceCloseTableModal";
import { Pagination, SortButton, SortDirection } from "./common";
import styles from "./TableList.module.css";
import { hasContent, isNullish, isEmpty } from "@block52/ui-sdk/helpers";
import { useLanguage } from "../i18n/useLanguage";
import { useTournamentLobby } from "../hooks/tournament/useTournamentLobby";
import { TournamentListRows } from "./tournament/TournamentListRows";
import { tournamentListRow } from "@block52/poker-ui-core/utils/tournamentListRow";
import { parseTournamentGameId } from "@block52/poker-ui-core/utils/tableUrl";
import { describeAnteSchedule } from "@block52/poker-ui-core/utils/anteRule";

const PAGE_SIZE = 20;

/**
 * Format buy-in display based on game format.
 *
 * SNG/Tournament with a protocol fee configured: shows the buy-in split into its
 * prize-pool portion and protocol cut, e.g. "$9.00 (8.10 + 0.90)". The split uses
 * the governable `protocolFeeBps` from the game config via the shared, tested util
 * — NOT a hardcoded 10% (poker-vm#2592, Commandment #7). When no protocol fee is
 * configured, no split is shown.
 *
 * Cash Game: shows the min-max range.
 */
const formatBuyIn = (game: GameWithFormat) => {
    const isTournament = isTournamentFormat(game.gameFormat);
    const minBuyIn = formatMicroAsUsdc(game.minBuyIn, 2);

    if (isTournament) {
        const breakdown = computeSngEntryBreakdown(game.minBuyIn, game.entryFee, game.protocolFeeBps);
        if (breakdown.hasProtocolFee) {
            const prizePool = formatMicroAsUsdc(breakdown.prizePoolPortion, 2);
            const fee = formatMicroAsUsdc(breakdown.protocolCut, 2);
            return `$${minBuyIn} (${prizePool} + ${fee})`;
        }
        return `$${minBuyIn}`;
    }

    const maxBuyIn = formatMicroAsUsdc(game.maxBuyIn, 2);
    return `$${minBuyIn} - $${maxBuyIn}`;
};

/**
 * TableList - Displays available poker tables in a table format
 * Used on the landing page RHS
 * Join buttons open tables in a new tab for better user experience
 */
interface TableListProps {
    onCreateTable?: () => void;
}

/** A scheduled sit-and-go's phase at render time (poker-vm#2680). */
const scheduledPhase = (game: GameWithFormat): ScheduledSngPhase =>
    scheduledSngPhase({ scheduledStartTime: game.scheduledStartTime, minPlayers: game.minPlayers, registered: game.currentPlayers, nowMs: Date.now() });

/** "Starts 20:30 · min 4" for a scheduled sit-and-go; "" otherwise. */
const scheduledLabel = (game: GameWithFormat): string => {
    const phase = scheduledPhase(game);
    if (phase === "unscheduled" || isNullish(game.scheduledStartTime)) return "";
    if (phase === "cancelled") return "Cancelled: not enough players";
    if (phase === "ready") return "Starting";
    return [`Starts ${formatStartsAt(game.scheduledStartTime)} · min ${game.minPlayers}`, formatLateRegistration(game.lateRegistrationLevels)].filter(hasContent).join(" · ");
};

const TableList: React.FC<TableListProps> = ({ onCreateTable }) => {
    const { t } = useLanguage();
    const { games: rawGames, isLoading, error, refetch } = useFindGames();
    const { deleteGame, isDeleting } = useDeleteGame();
    const { forceCloseGame, isClosing } = useForceCloseGame();
    const { address: cosmosAddress } = useCosmosWallet();
    const [deleteModalGameId, setDeleteModalGameId] = useState<string | null>(null);
    const [forceCloseGameTarget, setForceCloseGameTarget] = useState<GameWithFormat | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [playersSortDir, setPlayersSortDir] = useState<SortDirection>(null);
    const [formatSortDir, setFormatSortDir] = useState<SortDirection>(null);
    const [buyInSortDir, setBuyInSortDir] = useState<SortDirection>(null);
    const [gameIdSearch, setGameIdSearch] = useState("");
    const [showTreasuryOnly, setShowTreasuryOnly] = useState(!!treasuryAddress);
    // The treasury toggle is not RENDERED below the sm breakpoint (it doesn't
    // fit the 328px card header). A `hidden` class is not enough: it stays
    // tabbable and can still contribute to the flex layout calculation.
    // matchMedia is guarded (same as stageGeometry) — jsdom lacks it; the
    // fallback is sm-up, i.e. today's desktop rendering.
    const [isSmUp, setIsSmUp] = useState<boolean>(() =>
        typeof window.matchMedia === "function" ? window.matchMedia("(min-width: 640px)").matches : true
    );

    useEffect(() => {
        if (typeof window.matchMedia !== "function") return;
        const mq = window.matchMedia("(min-width: 640px)");
        const onChange = (e: MediaQueryListEvent) => setIsSmUp(e.matches);
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);

    const handlePlayersSortClick = useCallback(() => {
        setPlayersSortDir(prev => {
            if (isNullish(prev)) return "desc";
            if (prev === "desc") return "asc";
            return null;
        });
        setFormatSortDir(null);
        setBuyInSortDir(null);
        setCurrentPage(1);
    }, []);

    const handleFormatSortClick = useCallback(() => {
        setFormatSortDir(prev => {
            if (isNullish(prev)) return "asc";
            if (prev === "asc") return "desc";
            return null;
        });
        setPlayersSortDir(null);
        setBuyInSortDir(null);
        setCurrentPage(1);
    }, []);

    const handleBuyInSortClick = useCallback(() => {
        setBuyInSortDir(prev => {
            if (isNullish(prev)) return "asc";
            if (prev === "asc") return "desc";
            return null;
        });
        setPlayersSortDir(null);
        setFormatSortDir(null);
        setCurrentPage(1);
    }, []);

    const handleGameIdSearch = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setGameIdSearch(e.target.value);
        setCurrentPage(1);
    }, []);

    // Filter by treasury toggle, game ID search, then sort
    const games = React.useMemo(() => {
        // A tournament's directed tables are not tables to join: the tournament is one row (below).
        let filtered = rawGames.filter(g => isNullish(parseTournamentGameId(g.gameId)));
        if (showTreasuryOnly && treasuryAddress) {
            filtered = filtered.filter(g => g.creator === treasuryAddress);
        }
        if (gameIdSearch.trim()) {
            const q = gameIdSearch.trim().toLowerCase();
            // Match on either the table name or the gameId.
            filtered = filtered.filter(g => `${g.name ?? ""} ${g.gameId}`.toLowerCase().includes(q));
        }
        if (!isNullish(playersSortDir)) {
            return [...filtered].sort((a, b) => (playersSortDir === "desc" ? b.currentPlayers - a.currentPlayers : a.currentPlayers - b.currentPlayers));
        }
        if (!isNullish(formatSortDir)) {
            return [...filtered].sort((a, b) => {
                const cmp = String(a.gameFormat).localeCompare(String(b.gameFormat));
                return formatSortDir === "asc" ? cmp : -cmp;
            });
        }
        if (!isNullish(buyInSortDir)) {
            return [...filtered].sort((a, b) => {
                const diff = Number(a.minBuyIn) - Number(b.minBuyIn);
                return buyInSortDir === "asc" ? diff : -diff;
            });
        }
        return sortTablesByAvailableSeats(filtered);
    }, [rawGames, showTreasuryOnly, gameIdSearch, playersSortDir, formatSortDir, buyInSortDir]);

    const pagedGames = React.useMemo(() => {
        const start = (currentPage - 1) * PAGE_SIZE;
        return games.slice(start, start + PAGE_SIZE);
    }, [games, currentPage]);

    // Check if there are any cash games to determine if we should show Stakes column
    const hasCashGames = React.useMemo(() => {
        return games.some(game => !isTournamentFormat(game.gameFormat));
    }, [games]);

    // Use environment variables for club branding
    // Defaults to poker.svg icon for table listings (appropriate for poker context)
    // Clubs can override by setting VITE_CLUB_LOGO and VITE_CLUB_NAME in .env
    const clubLogo = import.meta.env.VITE_CLUB_LOGO || "/poker.svg";
    const clubName = import.meta.env.VITE_CLUB_NAME || "Texas Hodl";

    // Multi-table tournaments are rows of this list too: one row per tournament, with its runners.
    const { cards: tournamentCards } = useTournamentLobby();
    const tournamentRows = React.useMemo(() => {
        const q = gameIdSearch.trim().toLowerCase();
        return tournamentCards.map(tournamentListRow).filter(r => hasContent(q) ? r.tournamentId.toLowerCase().includes(q) : true);
    }, [tournamentCards, gameIdSearch]);

    // Copy to clipboard utility with error handling
    const copyToClipboard = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
        } catch (err) {
            console.error("Failed to copy to clipboard:", err);
        }
    };

    // Handle delete game
    const handleDeleteGame = useCallback(async () => {
        if (!deleteModalGameId) return;
        const result = await deleteGame(deleteModalGameId);
        if (result) {
            // Refresh the games list after successful deletion
            refetch();
        }
    }, [deleteModalGameId, deleteGame, refetch]);

    // Handle force-close (non-empty cash table — refunds everyone)
    const handleForceCloseGame = useCallback(async () => {
        if (!forceCloseGameTarget) return;
        const result = await forceCloseGame(forceCloseGameTarget.gameId);
        if (result) {
            refetch();
        }
    }, [forceCloseGameTarget, forceCloseGame, refetch]);

    // Check if user is the creator of a game
    const isCreator = (game: GameWithFormat) => {
        return cosmosAddress && game.creator && game.creator.toLowerCase() === cosmosAddress.toLowerCase();
    };

    // Check if a game can be deleted (no active players)
    const canDelete = (game: GameWithFormat) => {
        return isCreator(game) && game.currentPlayers === 0;
    };

    // Cash-only force-close: creator + non-empty. SNG/Tournament is
    // deliberately excluded — refund semantics for a partial tournament are
    // a separate product decision (see block52/poker-vm#2173).
    const canForceClose = (game: GameWithFormat) => {
        return isCreator(game) && game.currentPlayers > 0 && isCashFormat(game.gameFormat);
    };

    // True for non-empty SNG/Tournament tables the creator owns — we render
    // the button disabled with a tooltip so the creator knows the action
    // exists but is blocked for tournaments.
    const canShowForceCloseDisabled = (game: GameWithFormat) => {
        return isCreator(game) && game.currentPlayers > 0 && !isCashFormat(game.gameFormat);
    };

    if (isLoading) {
        return (
            <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
                <div className="px-6 py-4 bg-gray-900 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-white">{t("lobby.available")}</h2>
                </div>
                <div className="flex items-center justify-center py-12">
                    <svg className="animate-spin h-8 w-8 mr-3 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                    </svg>
                    <span className="text-white text-lg">{t("lobby.loading")}</span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
                <div className="px-6 py-4 bg-gray-900 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-white">{t("lobby.available")}</h2>
                </div>
                <div className="text-center py-12">
                    <div className="text-red-400 mb-4">
                        <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                            />
                        </svg>
                    </div>
                    <p className="text-gray-300 mb-4">{error.message}</p>
                    <button onClick={refetch} className={`px-4 py-2 rounded-lg text-white transition-all hover:opacity-90 ${styles.actionButton}`}>
                        {t("lobby.retry")}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
            {/* Header — stacks vertically below sm so the search box gets real
                width instead of being crushed by three children on one line */}
            <div className="px-6 py-4 bg-gray-900 border-b border-gray-700 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
                <h2 className="text-xl font-bold text-white sm:shrink-0">{t("lobby.available")}</h2>
                {isSmUp && (
                    <div className="flex items-center gap-3 ml-auto">
                        {treasuryAddress && (
                            <label className="flex items-center gap-2 cursor-pointer shrink-0">
                                <span className="text-sm text-gray-400 select-none">Treasury Only Tables</span>
                                <button
                                    role="switch"
                                    aria-checked={showTreasuryOnly}
                                    onClick={() => setShowTreasuryOnly(v => !v)}
                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${showTreasuryOnly ? "bg-blue-600" : "bg-gray-600"}`}
                                >
                                    <span
                                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${showTreasuryOnly ? "translate-x-4" : "translate-x-1"}`}
                                    />
                                </button>
                            </label>
                        )}
                    </div>
                )}
                <div className="relative w-full sm:max-w-xs">
                    <svg
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35M17 11A6 6 0 111 11a6 6 0 0116 0z" />
                    </svg>
                    <input
                        type="text"
                        value={gameIdSearch}
                        onChange={handleGameIdSearch}
                        placeholder={t("lobby.search")}
                        className="w-full pl-9 pr-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                </div>
            </div>

            {/* Table.
                Below sm: fixed layout with a reduced 4-column set (Table ID,
                Players, Buy-In, Action) whose % widths sum to 100 — the table can
                never outgrow the card, so the wrapper needs no horizontal scroll.
                From sm up: auto layout with the original px widths (moved from the
                old colgroup onto the th cells) and the scroll wrapper restored. */}
            <div className="overflow-visible sm:overflow-x-auto">
                <table className="w-full table-fixed sm:table-auto">
                    <thead className="bg-gray-900">
                        <tr>
                            <th className="hidden sm:table-cell sm:w-[150px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400">{t("lobby.club")}</th>
                            <th className="w-[38%] sm:w-[140px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400">{t("lobby.tableId")}</th>
                            {hasCashGames && (
                                <th className="hidden sm:table-cell sm:w-[150px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400">{t("lobby.stakes")}</th>
                            )}
                            {/* Format sorting is only reachable from md up — the column
                                (and its SortButton) is not rendered below that. */}
                            <th className="hidden md:table-cell md:w-[120px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400">
                                <SortButton label={t("lobby.format")} direction={formatSortDir} onClick={handleFormatSortClick} />
                            </th>
                            <th className="hidden sm:table-cell sm:w-[160px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400">{t("lobby.game")}</th>
                            <th className="w-[18%] sm:w-[100px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400">
                                <SortButton label={t("lobby.players")} direction={playersSortDir} onClick={handlePlayersSortClick} />
                            </th>
                            <th className="w-[24%] sm:w-[190px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400">
                                <SortButton label={t("lobby.buyIn")} direction={buyInSortDir} onClick={handleBuyInSortClick} />
                            </th>
                            <th className="w-[20%] sm:w-[80px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400">{t("lobby.action")}</th>
                            {/* Creator-only manage column (delete / force-close). Looks
                                empty to non-creators but is NOT dead — hidden on mobile
                                rather than deleted. */}
                            <th className="hidden sm:table-cell sm:w-[90px] px-2 sm:px-4 py-3 text-center text-sm font-semibold text-gray-400"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700">
                        {isEmpty(games) && isEmpty(tournamentRows) ? (
                            <tr>
                                {/* colSpan is the MAX column count; browsers clamp it to the
                                    columns actually rendered at the breakpoint, so with the
                                    table at w-full this centres inside the card at every width
                                    (it used to inherit the overflowing 597px track). */}
                                <td colSpan={9} className="px-6 py-12 text-center text-gray-400">
                                    <div className="mb-4">
                                        <svg className="w-12 h-12 mx-auto text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth="1.5"
                                                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                                            />
                                        </svg>
                                    </div>
                                    <p className="text-gray-400 mb-1">{t("lobby.noTables")}</p>
                                    <p className="text-gray-500 text-sm">{t("lobby.createFirst")}</p>
                                    {onCreateTable && (
                                        <button
                                            type="button"
                                            onClick={onCreateTable}
                                            className="mt-4 px-4 py-2 text-sm text-white rounded-lg transition duration-300 shadow-md bg-blue-600 hover:bg-blue-700"
                                        >
                                            {t("lobby.createTable")}
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ) : (
                            <>
                            <TournamentListRows rows={tournamentRows} hasCashGames={hasCashGames} clubName={clubName} clubLogo={clubLogo} />
                            {pagedGames.map((game: GameWithFormat) => {
                                const isTournament = isTournamentFormat(game.gameFormat);
                                return (
                                    <tr key={game.gameId} className="hover:bg-gray-700/50 transition-colors">
                                        <td className="hidden sm:table-cell px-2 sm:px-4 py-4">
                                            <div className="flex items-center justify-center gap-2">
                                                <img src={clubLogo} alt={clubName} className="w-6 h-6 object-contain" />
                                                <span className="text-white">{clubName}</span>
                                            </div>
                                        </td>
                                        <td className="px-2 sm:px-4 py-4">
                                            <div className="flex items-center justify-center gap-2 min-w-0">
                                                {/* Named tables (poker-vm#337) show their name; unnamed fall
                                                    back to the truncated gameId (name stays undefined in data). */}
                                                {game.name ? (
                                                    <span className="text-white text-sm font-semibold truncate" title={game.gameId}>
                                                        {game.name}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-300 font-mono text-sm truncate" title={game.gameId}>
                                                        {truncateMiddle(game.gameId, 4, 4)}
                                                    </span>
                                                )}
                                                <button
                                                    onClick={() => copyToClipboard(game.gameId)}
                                                    className="text-gray-400 hover:text-white hover:opacity-90 transition-colors"
                                                    title="Copy game ID"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth="2"
                                                            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                                        />
                                                    </svg>
                                                </button>
                                            </div>
                                        </td>
                                        {hasCashGames && (
                                            <td className="hidden sm:table-cell px-2 sm:px-4 py-4 text-center">
                                                {!isTournament ? (
                                                    <span className="text-white font-bold">
                                                        ${formatMicroAsUsdc(game.smallBlind, 2)} / ${formatMicroAsUsdc(game.bigBlind, 2)}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-500">-</span>
                                                )}
                                            </td>
                                        )}
                                        <td className="hidden md:table-cell px-2 sm:px-4 py-4 text-center">
                                            {/* A scheduled sit-and-go is a Tournament (ui#823), as the create form calls it. */}
                                            <span className="text-white capitalize" data-testid="lobby-format">
                                                {displayGameFormat(game.gameFormat, game.scheduledStartTime, formatGameFormatDisplay)}
                                            </span>
                                        </td>
                                        {/* The game as the table header names it (ui#824): the limit spelled out
                                            when it is not no-limit — "Pot-Limit Omaha", not just "Omaha". */}
                                        <td className="hidden sm:table-cell px-2 sm:px-4 py-4 text-center">
                                            <span className="text-white" data-testid="lobby-game">
                                                {formatTableGameDisplay(toGameVariant(game.gameVariant), game.bettingLimit)}
                                            </span>
                                        </td>
                                        <td className="px-2 sm:px-4 py-4 text-center">
                                            <span className="text-white font-semibold">
                                                {game.currentPlayers}/{game.maxPlayers}
                                            </span>
                                            {scheduledLabel(game) && (
                                                <span className="block text-xs text-blue-300 mt-1" data-testid="scheduled-start-label">
                                                    {scheduledLabel(game)}
                                                </span>
                                            )}
                                            {isTournament && (
                                                <span className="block text-xs text-gray-400 mt-1" data-testid="lobby-antes">
                                                    {describeAnteSchedule(game.blindStructure)}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-2 sm:px-4 py-4 text-center">
                                            <span className="block truncate text-gray-300 font-mono text-sm" title={formatBuyIn(game)}>
                                                {formatBuyIn(game)}
                                            </span>
                                        </td>
                                        <td className="px-2 sm:px-4 py-4 text-center">
                                            <a
                                                href={`/table/${game.gameId}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label={`Join ${displayGameFormat(game.gameFormat, game.scheduledStartTime, formatGameFormatDisplay)} table with ${game.currentPlayers} of ${game.maxPlayers} players, blinds $${formatMicroAsUsdc(game.smallBlind, 2)}/$${formatMicroAsUsdc(game.bigBlind, 2)}`}
                                                className={`inline-block px-3 sm:px-4 py-2 text-white text-sm font-semibold rounded-lg transition-all hover:opacity-90 ${styles.actionButton}`}
                                            >
                                                {scheduledPhase(game) === "cancelled" ? "Cancelled" : game.currentPlayers === game.maxPlayers ? "Full" : "Join"}
                                            </a>
                                        </td>
                                        <td className="hidden sm:table-cell px-2 sm:px-4 py-4 text-center">
                                            {canDelete(game) && (
                                                <button
                                                    onClick={() => setDeleteModalGameId(game.gameId)}
                                                    disabled={isDeleting}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white text-sm font-semibold rounded-lg transition-colors"
                                                    title="Delete table"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth="2"
                                                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                        />
                                                    </svg>
                                                </button>
                                            )}
                                            {canForceClose(game) && (
                                                <button
                                                    onClick={() => setForceCloseGameTarget(game)}
                                                    disabled={isClosing}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white text-sm font-semibold rounded-lg transition-colors"
                                                    title="Close table and refund all players"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth="2"
                                                            d="M6 18L18 6M6 6l12 12"
                                                        />
                                                    </svg>
                                                </button>
                                            )}
                                            {canShowForceCloseDisabled(game) && (
                                                <button
                                                    disabled
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-600 text-gray-300 text-sm font-semibold rounded-lg cursor-not-allowed"
                                                    title="Tournaments can't be force-closed."
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth="2"
                                                            d="M6 18L18 6M6 6l12 12"
                                                        />
                                                    </svg>
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                            </>
                        )}
                    </tbody>
                </table>
            </div>

            <Pagination currentPage={currentPage} totalItems={games.length} pageSize={PAGE_SIZE} onPageChange={setCurrentPage} />

            {/* Delete Table Modal — empty-table path */}
            <DeleteTableModal
                isOpen={!!deleteModalGameId}
                onClose={() => setDeleteModalGameId(null)}
                onConfirm={handleDeleteGame}
                gameId={deleteModalGameId || ""}
            />

            {/* Force-close Table Modal — non-empty cash-table path (#2173) */}
            <ForceCloseTableModal
                isOpen={!!forceCloseGameTarget}
                onClose={() => setForceCloseGameTarget(null)}
                onConfirm={handleForceCloseGame}
                gameId={forceCloseGameTarget?.gameId || ""}
                seatedPlayerCount={forceCloseGameTarget?.currentPlayers || 0}
            />
        </div>
    );
};

export default TableList;
