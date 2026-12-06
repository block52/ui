/**
 * Create table (ui#1039): the short answer each step shows once it is picked
 * (the pills along the top of the card) and the summary before Create game.
 */
import { BettingLimit, GameVariant } from "@block52/poker-vm-sdk";
import { hasContent } from "@block52/ui-sdk/helpers";
import { BLIND_LEVELS, SNG_BLINDS } from "@block52/poker-ui-core/constants/blindLevels";
import { BLIND_STRUCTURE_CHOICES, type BlindStructureChoice } from "@block52/poker-ui-core/utils/blindStructureChoice";
import { bettingLimitLabel } from "@block52/poker-ui-core/utils/gameFormatUtils";
import type { AnteFormState } from "@block52/poker-ui-core/utils/anteRule";
import { createGameTypeLabel, type CreateGameType } from "./createGameType";
import { lateRegistrationOptionLabel } from "./scheduledSng";
import { buyInPresetFor, formatDollars, formatStakes, splitChoiceLabel, type CreateTableStep } from "./createTableSteps";

/** Everything the create card has picked so far. */
export interface CreateTableValues {
    type: CreateGameType;
    variant: GameVariant;
    limit: BettingLimit;
    /** Cash: index into BLIND_LEVELS. */
    stakesIndex: number;
    maxPlayers: number;
    minPlayers: number;
    minBuyInBB: number;
    maxBuyInBB: number;
    /** Sit & Go / Tournament seats. */
    seats: number;
    /** Tournament start, a datetime-local value. */
    startLocal: string;
    tournamentMinPlayers: number;
    lateRegLevels: number;
    entry: number;
    stack: number;
    structure: BlindStructureChoice;
    /** Index into SNG_BLINDS. */
    openingBlindsIndex: number;
    levelMinutes: number;
    ante: AnteFormState;
    /** The table name as the chain stores it ("" = no name). */
    name: string;
}

/** The game as a short phrase: "No-Limit Hold'em", "Pot-Limit Omaha". */
export const gameLabel = (variant: GameVariant, limit: BettingLimit): string =>
    `${bettingLimitLabel(limit)} ${variant === GameVariant.OMAHA ? "Omaha" : "Hold'em"}`;

/** "Mon 8 Dec, 7:30 pm" for a datetime-local value; "" if it does not parse. */
export const startLabel = (local: string): string => {
    const date = new Date(local);
    if (!hasContent(local) || Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("en-AU", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

const structureName = (choice: BlindStructureChoice): string => splitChoiceLabel(BLIND_STRUCTURE_CHOICES.find(c => c.value === choice)?.label ?? choice).name;

const anteLabel = (ante: AnteFormState): string => (ante.enabled ? `Antes ${ante.percentOfBigBlind}% from level ${ante.startLevel}` : "No antes");

/** The short answer a step shows once it is picked. */
export const stepAnswer = (step: CreateTableStep, v: CreateTableValues): string => {
    switch (step) {
        case "type":
            return createGameTypeLabel(v.type);
        case "game":
            return v.variant === GameVariant.OMAHA ? "Omaha" : "Hold'em";
        case "limit":
            return bettingLimitLabel(v.limit);
        case "stakes": {
            const level = BLIND_LEVELS[v.stakesIndex];
            return level ? formatStakes(level.smallBlind, level.bigBlind) : "";
        }
        case "maxPlayers":
        case "seats":
            return `${v.type === "cash" ? v.maxPlayers : v.seats}-max`;
        case "minPlayers":
            return `Deals at ${v.minPlayers}`;
        case "buyIn":
            return `${buyInPresetFor(v.minBuyInBB, v.maxBuyInBB)?.label ?? "Custom"} ${v.minBuyInBB}–${v.maxBuyInBB} BB`;
        case "start":
            return startLabel(v.startLocal);
        case "entry":
            return `${formatDollars(v.entry)} in`;
        case "stack":
            return `${v.stack.toLocaleString("en-US")} chips`;
        case "structure":
            return structureName(v.structure);
        case "openingBlinds": {
            const b = SNG_BLINDS[v.openingBlindsIndex];
            return b ? `${b.smallBlind} / ${b.bigBlind}` : "";
        }
        case "levelTime":
            return `${v.levelMinutes} min levels`;
        case "customStructure":
            return "Written";
        case "antes":
            return anteLabel(v.ante);
        case "name":
            return hasContent(v.name) ? v.name : "No name";
        case "summary":
            return "";
    }
};

export interface SummaryRow {
    label: string;
    value: string;
}

/** The headline of the summary: "No-Limit Hold'em · $1 / $2" or "Sit & Go · No-Limit Hold'em". */
export const summaryTitle = (v: CreateTableValues): string => {
    const game = gameLabel(v.variant, v.limit);
    if (v.type === "cash") return `${game} · ${stepAnswer("stakes", v)}`;
    return `${createGameTypeLabel(v.type)} · ${game}`;
};

/** The summary's rows, in the order the questions were asked. */
export const summaryRows = (v: CreateTableValues, buyInRange: { min: number; max: number }): SummaryRow[] => {
    if (v.type === "cash") {
        return [
            { label: "Seats", value: `${v.maxPlayers} (deals at ${v.minPlayers})` },
            { label: "Buy-in", value: `${formatDollars(buyInRange.min)} – ${formatDollars(buyInRange.max)} (${v.minBuyInBB}–${v.maxBuyInBB} BB)` },
            { label: "Name", value: stepAnswer("name", v) }
        ];
    }
    const blinds =
        v.structure === "ladder" || v.structure === "doubling"
            ? `${structureName(v.structure)} from ${stepAnswer("openingBlinds", v)}, ${v.levelMinutes} min levels`
            : structureName(v.structure);
    return [
        { label: "Players", value: String(v.seats) },
        ...(v.type === "tournament"
            ? [
                  { label: "Starts", value: `${startLabel(v.startLocal)} (needs ${v.tournamentMinPlayers})` },
                  { label: "Late reg", value: lateRegistrationOptionLabel(v.lateRegLevels) }
              ]
            : []),
        { label: "Buy-in", value: formatDollars(v.entry) },
        { label: "Stack", value: stepAnswer("stack", v) },
        { label: "Blinds", value: blinds },
        { label: "Antes", value: anteLabel(v.ante) },
        { label: "Name", value: stepAnswer("name", v) }
    ];
};
