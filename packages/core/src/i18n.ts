/**
 * Text for the core helpers that the table shows (seat, pot and status lines).
 *
 * The core package has no language state of its own: the app hands it its
 * translator once at start-up ({@link setTranslator}; block52/ui does this in
 * src/i18n). Until then, or for another app that never sets one, the English
 * text below is used.
 */
export type CoreTranslator = (key: CoreTextKey, values?: Record<string, string | number>) => string;

const EN = {
    "banner.mainPot": "Main Pot",
    "banner.sidePot": "Side Pot",
    "banner.sidePotNumber": "Side Pot {number}",
    "bet.pot": "Pot",
    "buyIn.seatDrawn": "Your seat is drawn at random",
    "felt.confirmJoin": "Confirm & Join Seat {seat}",
    "felt.confirmJoinDrawn": "Confirm & Join",
    "felt.openSeat": "Open Seat",
    "felt.seatEmpty": "Seat {seat}, empty",
    "felt.seatOpen": "Seat {seat}, open",
    "felt.sitInSeat": "Sit in seat {seat}",
    "felt.totalPot": "Total Pot",
    "status.bigBlind": "Big Blind",
    "status.dealer": "Dealer",
    "status.handComplete": "Hand complete - waiting for next hand",
    "status.playerAtSeat": "player at seat {seat}",
    "status.seatedAt": "You are seated at position {seat}",
    "status.smallBlind": "Small Blind",
    "status.waitingFor": "Waiting for {player} to act",
    "status.yourTurn": "Your turn to act!",
} as const;

export type CoreTextKey = keyof typeof EN;

const english: CoreTranslator = (key, values) =>
    values ? EN[key].replace(/\{(\w+)\}/g, (placeholder, name: string) => (name in values ? String(values[name]) : placeholder)) : EN[key];

let translator: CoreTranslator = english;

/** Use the app's translator for the core helpers' text. */
export const setTranslator = (fn: CoreTranslator): void => {
    translator = fn;
};

/** The core helpers' text in the player's language (English until the app sets a translator). */
export const t: CoreTranslator = (key, values) => translator(key, values);
