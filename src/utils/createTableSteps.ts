/**
 * Create table, one question at a time (ui#1039). Which questions a table asks,
 * in what order, and the choices each offers as pills. The card itself only
 * renders the current step; everything it decides comes from here.
 */
import type { CreateGameType } from "./createGameType";
import { blindsLabel } from "./blindsLabel";

export type CreateTableStep =
    | "type"
    | "game"
    | "limit"
    | "stakes"
    | "maxPlayers"
    | "minPlayers"
    | "buyIn"
    | "seats"
    | "start"
    | "entry"
    | "stack"
    | "structure"
    | "openingBlinds"
    | "levelTime"
    | "customStructure"
    | "antes"
    | "name"
    | "summary";

export interface StepListInput {
    type: CreateGameType;
    /** More than one betting limit for the chosen game (else the limit step is skipped). */
    hasLimitChoice: boolean;
    /** The blind structure takes the opening blinds and level time from the form (ladder, doubling). */
    structureUsesFormBlinds: boolean;
    /** The blind structure is written out by hand. */
    structureIsCustom: boolean;
}

/** The questions a table asks, in order, ending with the summary. */
export const createTableStepList = ({ type, hasLimitChoice, structureUsesFormBlinds, structureIsCustom }: StepListInput): CreateTableStep[] => {
    const opening: CreateTableStep[] = ["type", "game", ...(hasLimitChoice ? (["limit"] as CreateTableStep[]) : [])];
    if (type === "cash") return [...opening, "stakes", "maxPlayers", "minPlayers", "buyIn", "name", "summary"];
    return [
        ...opening,
        "seats",
        ...(type === "tournament" ? (["start"] as CreateTableStep[]) : []),
        "entry",
        "stack",
        "structure",
        ...(structureUsesFormBlinds ? (["openingBlinds", "levelTime"] as CreateTableStep[]) : []),
        ...(structureIsCustom ? (["customStructure"] as CreateTableStep[]) : []),
        "antes",
        "name",
        "summary"
    ];
};

/** The step after `step`; the last step stays put. A step no longer in the list restarts at the first. */
export const nextStep = (steps: readonly CreateTableStep[], step: CreateTableStep): CreateTableStep => {
    const i = steps.indexOf(step);
    if (i < 0) return steps[0];
    return steps[Math.min(i + 1, steps.length - 1)];
};

/** The step before `step`, or undefined on the first (nothing to go back to). */
export const previousStep = (steps: readonly CreateTableStep[], step: CreateTableStep): CreateTableStep | undefined => {
    const i = steps.indexOf(step);
    return i > 0 ? steps[i - 1] : undefined;
};

/** Steps already answered: everything before `step` (summary excluded). */
export const answeredSteps = (steps: readonly CreateTableStep[], step: CreateTableStep): CreateTableStep[] => {
    const i = steps.indexOf(step);
    return i < 0 ? [] : steps.slice(0, i).filter(s => s !== "summary");
};

/** How far through the questions `step` is, 0 to 1 (the summary is 1). */
export const stepProgress = (steps: readonly CreateTableStep[], step: CreateTableStep): number => {
    const i = steps.indexOf(step);
    return steps.length > 1 && i >= 0 ? i / (steps.length - 1) : 0;
};

/** What each question asks, as the card's heading. */
export const STEP_QUESTION: Record<CreateTableStep, string> = {
    type: "What are you running?",
    game: "Which game?",
    limit: "Betting limit?",
    stakes: "Stakes?",
    maxPlayers: "How many seats?",
    minPlayers: "Deal when how many are seated?",
    buyIn: "Buy-in range?",
    seats: "How many players?",
    start: "When does it start?",
    entry: "Buy-in?",
    stack: "Starting stack?",
    structure: "Blind structure?",
    openingBlinds: "Opening blinds?",
    levelTime: "How long is each level?",
    customStructure: "Write the structure",
    antes: "Antes?",
    name: "Name your table",
    summary: "Ready to deal"
};

/** Seats a single table can have (poker-vm#2667). */
export const SEAT_OPTIONS: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9];

/** The fewest players that can deal a table of `maxPlayers` seats: 2 up to the seat count. */
export const minPlayerOptions = (maxPlayers: number): number[] => SEAT_OPTIONS.filter(n => n <= maxPlayers);

/** A seat count's nickname, if it has one. */
export const seatNickname = (seats: number): string | undefined => (seats === 2 ? "Heads-up" : seats === 6 ? "6-max" : seats === 9 ? "Full ring" : undefined);

/** Cash stakes shown up front (indexes into BLIND_LEVELS); the rest open under "More stakes". */
export const FEATURED_STAKES_COUNT = 8;

/** Split BLIND_LEVELS-sized lists into the pills shown first and the ones behind "More". */
export const splitFeatured = <T>(items: readonly T[], featured: number): { shown: T[]; more: T[] } => ({
    shown: items.slice(0, featured),
    more: items.slice(featured)
});

export interface BuyInPreset {
    id: "standard" | "deep" | "deepStack";
    label: string;
    minBB: number;
    maxBB: number;
}

/** Cash buy-in ranges, in big blinds. */
export const CASH_BUY_IN_PRESETS: readonly BuyInPreset[] = [
    { id: "standard", label: "Standard", minBB: 20, maxBB: 100 },
    { id: "deep", label: "Deep", minBB: 40, maxBB: 200 },
    { id: "deepStack", label: "Deep Stack", minBB: 100, maxBB: 300 }
];

/** The preset matching a min/max in big blinds, if any. */
export const buyInPresetFor = (minBB: number, maxBB: number): BuyInPreset | undefined =>
    CASH_BUY_IN_PRESETS.find(p => p.minBB === minBB && p.maxBB === maxBB);

/** Blind levels an ante can start from (1-based, as shown). */
export const ANTE_START_LEVELS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8];

/** Sit & Go and Tournament entry fees, in dollars. */
export const ENTRY_OPTIONS: readonly number[] = [1, 5, 10, 20, 50, 100];

/** Starting stacks, in chips. */
export const STACK_OPTIONS: ReadonlyArray<{ chips: number; label: string }> = [
    { chips: 1000, label: "Turbo" },
    { chips: 1500, label: "Standard" },
    { chips: 3000, label: "Deep" }
];

/** Blind level lengths, in minutes. */
export const LEVEL_TIME_OPTIONS: ReadonlyArray<{ minutes: number; label: string }> = [
    { minutes: 3, label: "Hyper" },
    { minutes: 5, label: "Turbo" },
    { minutes: 10, label: "Standard" },
    { minutes: 15, label: "Deep" }
];

/** A blind structure choice's label as a pill: the name, and the detail under it (without the form's "(choose …)" hint). */
export const splitChoiceLabel = (label: string): { name: string; detail: string } => {
    const at = label.indexOf(" — ");
    if (at < 0) return { name: label, detail: "" };
    return { name: label.slice(0, at), detail: label.slice(at + 3).replace(/\s*\(choose[^)]*\)/, "") };
};

/** Dollars for the create card: "$5", "$0.50", "$1,000". */
export const formatDollars = (amount: number): string =>
    `$${amount.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** Cash stakes as the card shows them: "$1 / $2", "25c / 50c". */
export const formatStakes = (smallBlind: number, bigBlind: number): string => blindsLabel(String(smallBlind), String(bigBlind), false);

/** A tournament start can be used: it parses and is after `nowSeconds`. */
export const isStartInFuture = (unixSeconds: number, nowSeconds: number): boolean => Number.isFinite(unixSeconds) && unixSeconds > nowSeconds;
