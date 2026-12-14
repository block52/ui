import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SitAndGoAutoJoinModal from "./SitAndGoAutoJoinModal";
import { STORAGE_KEYS } from "../../constants/storageKeys";

// ui#837: a late (registration closed) or underfunded player must be able to
// dismiss the entry prompt and spectate instead of being trapped behind it.

let mockLatePhase: string = "not-started";
const mockBalance = jest.fn();
const mockJoin = jest.fn();
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }));

jest.mock("../../hooks/game/useGameOptions", () => ({
    useGameOptions: () => ({
        gameOptions: { maxBuyIn: "10000000", minBuyIn: "10000000", smallBlind: "100", bigBlind: "200", startingStack: "10000", maxPlayers: 6, minPlayers: 2, entryFee: "0" }
    })
}));
jest.mock("../../hooks/game/useVacantSeatData", () => ({
    useVacantSeatData: () => ({ emptySeatIndexes: [1, 2, 3], isUserAlreadyPlaying: false })
}));
jest.mock("../../hooks/playerActions/joinTable", () => ({ joinTable: (...args: unknown[]) => mockJoin(...args) }));
jest.mock("../../utils/cosmosAccountUtils", () => ({ getCosmosBalance: (...args: unknown[]) => mockBalance(...args) }));
jest.mock("../../context/NetworkContext", () => ({ useNetwork: () => ({ currentNetwork: { name: "fixture" } }) }));
jest.mock("../../context/GameStateContext", () => ({
    useGameStateContext: () => ({ subscribeToTable: jest.fn(), gameState: { players: [], gameOptions: {} }, gameFormat: "sit-and-go" })
}));
const mockTrackState = { players: [] };
jest.mock("../../context/gameState/LogicalTrackContext", () => ({ useLogicalTrack: () => ({ get: () => mockTrackState }) }));
jest.mock("../../utils/scheduledSng", () => ({
    ...jest.requireActual("../../utils/scheduledSng"),
    lateRegistrationPhase: () => mockLatePhase,
    lateRegistrationEndsAt: () => undefined,
    scheduledSngPhase: () => "unscheduled"
}));

const renderModal = () => render(<SitAndGoAutoJoinModal tableId="fixture-table" onJoinSuccess={jest.fn()} />);

beforeEach(() => {
    jest.clearAllMocks();
    mockLatePhase = "not-started";
    localStorage.setItem(STORAGE_KEYS.cosmosAddress, "fixture-address");
});

it("lets an underfunded player dismiss the prompt to spectate", async () => {
    mockBalance.mockResolvedValue("0");
    renderModal();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Not enough funds/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Watch" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockJoin).not.toHaveBeenCalled();
});

it("lets a late player dismiss the prompt once registration has closed", async () => {
    mockLatePhase = "closed";
    mockBalance.mockResolvedValue("50000000");
    renderModal();
    expect(await screen.findByTestId("late-registration-closed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Watch" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockJoin).not.toHaveBeenCalled();
});

it("Escape spectates", async () => {
    mockBalance.mockResolvedValue("0");
    renderModal();
    await screen.findByRole("dialog", { name: "Sit & Go Tournament" });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("still offers the seat to a funded player while registration is open", async () => {
    mockLatePhase = "open";
    mockBalance.mockResolvedValue("50000000");
    renderModal();
    await waitFor(() => expect(screen.getByRole("button", { name: "Take my seat · $10" })).toBeEnabled());
    expect(screen.getByRole("button", { name: "Watch" })).toBeInTheDocument();
});

it("offers both exits to an underfunded player and Return to Lobby goes to the lobby", async () => {
    mockBalance.mockResolvedValue("0");
    renderModal();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Not enough funds/ })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Watch" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Lobby" }));
    expect(mockNavigate).toHaveBeenCalledWith("/");
    expect(mockJoin).not.toHaveBeenCalled();
});

it("ignores Escape and disables both exits while a join is in flight", async () => {
    mockBalance.mockResolvedValue("50000000");
    mockJoin.mockReturnValue(new Promise(() => {}));
    renderModal();
    await waitFor(() => expect(screen.getByRole("button", { name: "Take my seat · $10" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Take my seat · $10" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Watch" })).toBeDisabled());
    expect(screen.getByRole("button", { name: "Lobby" })).toBeDisabled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
});

it("takes a drawn seat: joins without naming one, and doesn't spell out that seats are random (ui#969)", async () => {
    mockBalance.mockResolvedValue("50000000");
    mockJoin.mockReturnValue(new Promise(() => {}));
    renderModal();
    await screen.findByRole("dialog");
    expect(screen.queryByText(/drawn at random/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Take my seat · $10" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Take my seat · $10" }));
    await waitFor(() => expect(mockJoin).toHaveBeenCalledTimes(1));
    const [tableId, options] = mockJoin.mock.calls[0];
    expect(tableId).toBe("fixture-table");
    expect(options).toEqual({ amount: "10", format: "sit-and-go", gameState: mockTrackState });
    expect(options).not.toHaveProperty("seatNumber");
});

it("fits the table's facts on one card: format, buy-in, stack, blinds and players", async () => {
    mockBalance.mockResolvedValue("50000000");
    renderModal();
    await screen.findByRole("dialog");
    expect(screen.getByText("Sit & Go · Hold'em · 6-Max")).toBeInTheDocument();
    expect(screen.getByText("$10")).toBeInTheDocument();
    expect(screen.getByText("10,000")).toBeInTheDocument();
    expect(screen.getByText("100/200")).toBeInTheDocument();
    expect(screen.getByTestId("sng-players")).toHaveTextContent("3/6");
    expect(screen.queryByText(/Join this exciting/)).not.toBeInTheDocument();
});
