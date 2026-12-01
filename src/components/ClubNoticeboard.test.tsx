import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ClubNoticeboard } from "./ClubNoticeboard";

const mockGetNoticeboard = jest.fn();
// The same API object every render, as the real provider gives.
const mockApi = { getClubNoticeboard: mockGetNoticeboard };
jest.mock("../context/ClubApiContext", () => ({ useClubApi: () => mockApi }));

const show = () =>
    render(
        <MemoryRouter>
            <ClubNoticeboard handle="block52" className="box" />
        </MemoryRouter>
    );

describe("ClubNoticeboard", () => {
    beforeEach(() => mockGetNoticeboard.mockReset());

    it("shows the Circle's posts, with a link when one points at a table", async () => {
        mockGetNoticeboard.mockResolvedValue({
            enabled: true,
            posts: [
                { id: "a", headline: "Results", text: "Sunday freeroll: Ana won", image: null, jump: { type: "none" }, at: "2026-12-01T09:00:00Z" },
                { id: "b", headline: null, text: "PLO tonight", image: null, jump: { type: "table", gameId: "0xabc", name: "PLO" }, at: "2026-11-30T09:00:00Z" }
            ]
        });
        show();
        expect(await screen.findByText("Sunday freeroll: Ana won")).toBeInTheDocument();
        expect(screen.getByText("Results")).toBeInTheDocument();
        expect(screen.getByRole("link")).toHaveAttribute("href", "/table/0xabc");
        expect(mockGetNoticeboard).toHaveBeenCalledTimes(1);
        expect(mockGetNoticeboard).toHaveBeenCalledWith("block52", expect.any(String));
    });

    it("is hidden when the Circle has it off", async () => {
        mockGetNoticeboard.mockResolvedValue({ enabled: false, posts: [] });
        show();
        await waitFor(() => expect(mockGetNoticeboard).toHaveBeenCalled());
        expect(screen.queryByTestId("club-noticeboard")).toBeNull();
    });

    it("is hidden when the service has no noticeboard yet", async () => {
        mockGetNoticeboard.mockRejectedValue(new Error("404"));
        show();
        await waitFor(() => expect(mockGetNoticeboard).toHaveBeenCalled());
        expect(screen.queryByTestId("club-noticeboard")).toBeNull();
    });
});
