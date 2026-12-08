import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import FlagshipBlindsToken from "./FlagshipBlindsToken";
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

describe("FlagshipBlindsToken (Dan, 12-08)", () => {
    beforeEach(() => jest.clearAllMocks());

    it("shows nothing at a cash game", () => {
        mockUseBlindLevel.mockReturnValue(blinds({ isActive: false }));
        mockUsePayouts.mockReturnValue(noPayouts);
        const { container } = render(<FlagshipBlindsToken />);
        expect(container.firstChild).toBeNull();
    });

    it("shows the token at a sit-and-go, closed until tapped", () => {
        mockUseBlindLevel.mockReturnValue(blinds());
        mockUsePayouts.mockReturnValue(payouts());
        render(<FlagshipBlindsToken />);
        expect(screen.getByTestId("fs-blinds-token")).toBeInTheDocument();
        expect(screen.queryByTestId("fs-blinds-panel")).not.toBeInTheDocument();
    });

    it("opens on the blind schedule, with a Payouts tab that lists the places", () => {
        mockUseBlindLevel.mockReturnValue(blinds());
        mockUsePayouts.mockReturnValue(payouts());
        render(<FlagshipBlindsToken />);

        fireEvent.click(screen.getByTestId("fs-blinds-token"));
        expect(screen.getByTestId("fs-blinds-panel")).toBeInTheDocument();
        expect(screen.getByTestId("blinds-row-current")).toBeInTheDocument();
        expect(screen.getByTestId("fs-blinds-tab-blinds")).toHaveAttribute("aria-selected", "true");

        fireEvent.click(screen.getByTestId("fs-blinds-tab-payouts"));
        expect(screen.queryByTestId("blinds-row-current")).not.toBeInTheDocument();
        expect(screen.getByTestId("fs-payouts")).toHaveTextContent("$54");
        expect(screen.getByTestId("fs-payout-place-1")).toHaveTextContent(/1st\s*65%\s*\$35\.10/);
        expect(screen.getByTestId("fs-payout-place-2")).toHaveTextContent(/2nd\s*35%\s*\$18\.90/);
    });

    it("closes on a second tap, a tap outside and Esc", () => {
        mockUseBlindLevel.mockReturnValue(blinds());
        mockUsePayouts.mockReturnValue(payouts());
        render(<FlagshipBlindsToken />);
        const token = screen.getByTestId("fs-blinds-token");

        fireEvent.click(token);
        fireEvent.click(token);
        expect(screen.queryByTestId("fs-blinds-panel")).not.toBeInTheDocument();

        fireEvent.click(token);
        fireEvent.pointerDown(document.body);
        expect(screen.queryByTestId("fs-blinds-panel")).not.toBeInTheDocument();

        fireEvent.click(token);
        fireEvent.keyDown(document, { key: "Escape" });
        expect(screen.queryByTestId("fs-blinds-panel")).not.toBeInTheDocument();
    });

    it("shows only the blinds, with no tabs, before the payouts are known", () => {
        mockUseBlindLevel.mockReturnValue(blinds());
        mockUsePayouts.mockReturnValue(noPayouts);
        render(<FlagshipBlindsToken />);
        fireEvent.click(screen.getByTestId("fs-blinds-token"));
        expect(screen.queryByTestId("fs-blinds-tab-payouts")).not.toBeInTheDocument();
        expect(screen.getByTestId("blinds-row-current")).toBeInTheDocument();
    });
});
