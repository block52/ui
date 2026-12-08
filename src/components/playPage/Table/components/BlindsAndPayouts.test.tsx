import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import BlindsAndPayouts from "./BlindsAndPayouts";
import type { BlindLevelInfo } from "../../../../hooks/game/useBlindLevel";
import type { SitAndGoPayoutsReturn } from "../../../../hooks/game/useSitAndGoPayouts";

const mockUseBlindLevel = jest.fn<BlindLevelInfo, []>();
const mockUsePayouts = jest.fn<SitAndGoPayoutsReturn, []>();

jest.mock("../../../../hooks/game/useBlindLevel", () => ({ useBlindLevel: () => mockUseBlindLevel() }));
jest.mock("../../../../hooks/game/useSitAndGoPayouts", () => ({ useSitAndGoPayouts: () => mockUsePayouts() }));

const blinds = (overrides: Partial<BlindLevelInfo> = {}): BlindLevelInfo => ({
    level: 0,
    smallBlind: 50,
    bigBlind: 100,
    nextSmallBlind: 100,
    nextBigBlind: 200,
    currentBlindsFormatted: "50/100",
    nextBlindsFormatted: "100/200",
    secondsRemaining: 120,
    levelDurationSeconds: 300,
    isActive: true,
    hasTimer: true,
    ...overrides
});

// $54 pool (6 × $9): 1st $35.10 (65%), 2nd $18.90 (35%); USDC has 6 decimals.
const payouts = (): SitAndGoPayoutsReturn => ({
    isSitAndGo: true,
    prizePool: "54000000",
    places: [
        { place: 1, payout: "35100000" },
        { place: 2, payout: "18900000" }
    ]
});

const noPayouts: SitAndGoPayoutsReturn = { isSitAndGo: false, prizePool: null, places: [] };

describe("BlindsAndPayouts, in the settings menu (Dan, 12-08)", () => {
    beforeEach(() => jest.clearAllMocks());

    it("shows nothing at a cash game", () => {
        mockUseBlindLevel.mockReturnValue(blinds({ isActive: false }));
        mockUsePayouts.mockReturnValue(noPayouts);
        const { container } = render(<BlindsAndPayouts />);
        expect(container.firstChild).toBeNull();
    });

    it("opens on the blind schedule, with a Payouts tab that lists the places", () => {
        mockUseBlindLevel.mockReturnValue(blinds());
        mockUsePayouts.mockReturnValue(payouts());
        render(<BlindsAndPayouts />);

        expect(screen.getByTestId("blinds-row-current")).toBeInTheDocument();
        expect(screen.getByTestId("fs-blinds-tab-blinds")).toHaveAttribute("aria-selected", "true");

        fireEvent.click(screen.getByTestId("fs-blinds-tab-payouts"));
        expect(screen.queryByTestId("blinds-row-current")).not.toBeInTheDocument();
        expect(screen.getByTestId("fs-payouts")).toHaveTextContent("$54");
        expect(screen.getByTestId("fs-payout-place-1")).toHaveTextContent(/1st\s*65%\s*\$35\.10/);
        expect(screen.getByTestId("fs-payout-place-2")).toHaveTextContent(/2nd\s*35%\s*\$18\.90/);
    });

    it("shows only the blinds, with no tabs, before the payouts are known", () => {
        mockUseBlindLevel.mockReturnValue(blinds());
        mockUsePayouts.mockReturnValue(noPayouts);
        render(<BlindsAndPayouts />);
        expect(screen.queryByTestId("fs-blinds-tab-payouts")).not.toBeInTheDocument();
        expect(screen.getByTestId("blinds-row-current")).toBeInTheDocument();
    });
});
