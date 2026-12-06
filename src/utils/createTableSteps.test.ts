import {
    CASH_BUY_IN_PRESETS,
    answeredSteps,
    buyInPresetFor,
    createTableStepList,
    formatDollars,
    isStartInFuture,
    formatStakes,
    minPlayerOptions,
    nextStep,
    previousStep,
    seatNickname,
    splitChoiceLabel,
    splitFeatured,
    stepProgress
} from "./createTableSteps";

const base = { hasLimitChoice: true, structureUsesFormBlinds: true, structureIsCustom: false };

describe("createTableStepList", () => {
    it("asks a cash game type, game, limit, stakes, seats, minimum, buy-in, name", () => {
        expect(createTableStepList({ ...base, type: "cash" })).toEqual(["type", "game", "limit", "stakes", "maxPlayers", "minPlayers", "buyIn", "name", "summary"]);
    });

    it("skips the limit when the game has only one", () => {
        expect(createTableStepList({ ...base, type: "cash", hasLimitChoice: false })).not.toContain("limit");
    });

    it("asks a Sit & Go seats, entry, stack and blinds, with no start time", () => {
        expect(createTableStepList({ ...base, type: "sit-and-go" })).toEqual([
            "type", "game", "limit", "seats", "entry", "stack", "structure", "openingBlinds", "levelTime", "antes", "name", "summary"
        ]);
    });

    it("asks a Tournament its start after the seats", () => {
        const steps = createTableStepList({ ...base, type: "tournament" });
        expect(steps.indexOf("start")).toBe(steps.indexOf("seats") + 1);
    });

    it("asks for the written structure instead of opening blinds when custom", () => {
        const steps = createTableStepList({ ...base, type: "sit-and-go", structureUsesFormBlinds: false, structureIsCustom: true });
        expect(steps).toContain("customStructure");
        expect(steps).not.toContain("openingBlinds");
        expect(steps).not.toContain("levelTime");
    });

    it("asks a preset structure nothing more about blinds", () => {
        const steps = createTableStepList({ ...base, type: "sit-and-go", structureUsesFormBlinds: false });
        expect(steps).not.toContain("openingBlinds");
        expect(steps).not.toContain("customStructure");
    });
});

describe("moving between steps", () => {
    const steps = createTableStepList({ ...base, type: "cash" });

    it("goes forward and stays on the summary", () => {
        expect(nextStep(steps, "type")).toBe("game");
        expect(nextStep(steps, "summary")).toBe("summary");
    });

    it("restarts at the first step when the step left the list", () => {
        expect(nextStep(steps, "antes")).toBe("type");
    });

    it("goes back, and has nothing before the first", () => {
        expect(previousStep(steps, "game")).toBe("type");
        expect(previousStep(steps, "type")).toBeUndefined();
        expect(previousStep(steps, "antes")).toBeUndefined();
    });

    it("lists what has been answered", () => {
        expect(answeredSteps(steps, "stakes")).toEqual(["type", "game", "limit"]);
        expect(answeredSteps(steps, "summary")).toEqual(steps.filter(s => s !== "summary"));
        expect(answeredSteps(steps, "antes")).toEqual([]);
    });

    it("measures progress from 0 to 1", () => {
        expect(stepProgress(steps, "type")).toBe(0);
        expect(stepProgress(steps, "summary")).toBe(1);
        expect(stepProgress(steps, "antes")).toBe(0);
    });
});

describe("choices", () => {
    it("offers a minimum from 2 up to the seats", () => {
        expect(minPlayerOptions(4)).toEqual([2, 3, 4]);
        expect(minPlayerOptions(2)).toEqual([2]);
        expect(minPlayerOptions(1)).toEqual([]);
    });

    it("names heads-up, 6-max and full ring", () => {
        expect(seatNickname(2)).toBe("Heads-up");
        expect(seatNickname(6)).toBe("6-max");
        expect(seatNickname(9)).toBe("Full ring");
        expect(seatNickname(5)).toBeUndefined();
    });

    it("splits the featured stakes from the rest", () => {
        expect(splitFeatured([1, 2, 3, 4], 3)).toEqual({ shown: [1, 2, 3], more: [4] });
        expect(splitFeatured([1], 3)).toEqual({ shown: [1], more: [] });
    });

    it("finds the buy-in preset for a range", () => {
        expect(buyInPresetFor(40, 200)).toBe(CASH_BUY_IN_PRESETS[1]);
        expect(buyInPresetFor(30, 100)).toBeUndefined();
    });

    it("splits a structure label into a name and detail", () => {
        expect(splitChoiceLabel("Turbo — 10/20 doubling")).toEqual({ name: "Turbo", detail: "10/20 doubling" });
        expect(splitChoiceLabel("Custom")).toEqual({ name: "Custom", detail: "" });
        expect(splitChoiceLabel("Doubling — blinds double every level (choose the opening blinds and level time)")).toEqual({ name: "Doubling", detail: "blinds double every level" });
    });

    it("formats dollars and stakes", () => {
        expect(formatDollars(5)).toBe("$5");
        expect(formatDollars(0.5)).toBe("$0.50");
        expect(formatDollars(1000)).toBe("$1,000");
        expect(formatStakes(1, 2)).toBe("$1 / $2");
        expect(formatStakes(0.25, 0.5)).toBe("25c / 50c");
    });
});

describe("isStartInFuture", () => {
    it("needs a real time after now", () => {
        expect(isStartInFuture(200, 100)).toBe(true);
        expect(isStartInFuture(100, 100)).toBe(false);
        expect(isStartInFuture(NaN, 100)).toBe(false);
    });
});
