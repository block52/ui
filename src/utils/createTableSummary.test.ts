import { BettingLimit, GameVariant } from "@block52/poker-vm-sdk";
import { BLIND_LEVELS } from "@block52/poker-ui-core/constants/blindLevels";
import { gameLabel, startLabel, stepAnswer, summaryRows, summaryTitle, type CreateTableValues } from "./createTableSummary";

const oneTwo = BLIND_LEVELS.findIndex(l => l.bigBlind === 2);

const cash: CreateTableValues = {
    type: "cash",
    variant: GameVariant.TEXAS_HOLDEM,
    limit: BettingLimit.NO_LIMIT,
    stakesIndex: oneTwo,
    maxPlayers: 6,
    minPlayers: 2,
    minBuyInBB: 40,
    maxBuyInBB: 200,
    seats: 6,
    startLocal: "",
    tournamentMinPlayers: 2,
    lateRegLevels: 0,
    entry: 10,
    stack: 1500,
    structure: "ladder",
    openingBlindsIndex: 0,
    levelMinutes: 10,
    ante: { enabled: false, startLevel: 1, percentOfBigBlind: 10 },
    name: ""
};

describe("createTableSummary", () => {
    it("names the game", () => {
        expect(gameLabel(GameVariant.TEXAS_HOLDEM, BettingLimit.NO_LIMIT)).toBe("No-Limit Hold'em");
        expect(gameLabel(GameVariant.OMAHA, BettingLimit.POT_LIMIT)).toBe("Pot-Limit Omaha");
    });

    it("gives each cash answer in a few words", () => {
        expect(stepAnswer("type", cash)).toBe("Cash Game");
        expect(stepAnswer("game", cash)).toBe("Hold'em");
        expect(stepAnswer("limit", cash)).toBe("No-Limit");
        expect(stepAnswer("stakes", cash)).toBe("$1 / $2");
        expect(stepAnswer("maxPlayers", cash)).toBe("6-max");
        expect(stepAnswer("minPlayers", cash)).toBe("Deals at 2");
        expect(stepAnswer("buyIn", cash)).toBe("Deep 40–200 BB");
        expect(stepAnswer("name", cash)).toBe("No name");
        expect(stepAnswer("name", { ...cash, name: "friday-degens" })).toBe("friday-degens");
    });

    it("gives the Sit & Go answers", () => {
        const sng: CreateTableValues = { ...cash, type: "sit-and-go", seats: 9 };
        expect(stepAnswer("seats", sng)).toBe("9-max");
        expect(stepAnswer("entry", sng)).toBe("$10 in");
        expect(stepAnswer("stack", sng)).toBe("1,500 chips");
        expect(stepAnswer("structure", sng)).toBe("Ladder");
        expect(stepAnswer("openingBlinds", sng)).toBe("10 / 20");
        expect(stepAnswer("levelTime", sng)).toBe("10 min levels");
        expect(stepAnswer("antes", sng)).toBe("No antes");
        expect(stepAnswer("antes", { ...sng, ante: { enabled: true, startLevel: 3, percentOfBigBlind: 10 } })).toBe("Antes 10% from level 3");
    });

    it("titles the summary", () => {
        expect(summaryTitle(cash)).toBe("No-Limit Hold'em · $1 / $2");
        expect(summaryTitle({ ...cash, type: "sit-and-go" })).toBe("Sit & Go · No-Limit Hold'em");
    });

    it("lists the cash rows with the dollar buy-in", () => {
        expect(summaryRows(cash, { min: 80, max: 400 })).toEqual([
            { label: "Seats", value: "6 (deals at 2)" },
            { label: "Buy-in", value: "$80 – $400 (40–200 BB)" },
            { label: "Name", value: "No name" }
        ]);
    });

    it("adds the start and late reg for a Tournament", () => {
        const rows = summaryRows({ ...cash, type: "tournament", startLocal: "2026-12-08T19:30", tournamentMinPlayers: 4 }, { min: 0, max: 0 });
        expect(rows.map(r => r.label)).toEqual(["Players", "Starts", "Late reg", "Buy-in", "Stack", "Blinds", "Antes", "Name"]);
        expect(rows[5].value).toBe("Ladder from 10 / 20, 10 min levels");
    });

    it("leaves a bad start time blank", () => {
        expect(startLabel("")).toBe("");
        expect(startLabel("nope")).toBe("");
        expect(startLabel("2026-12-08T19:30")).toContain("8 Dec");
    });
});
