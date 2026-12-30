import React from "react";
import { render, screen } from "@testing-library/react";
import { PlayingCard } from "./PlayingCard";

describe("PlayingCard", () => {
    it("renders a face with rank-and-suit alt text", () => {
        render(<PlayingCard code="AS" />);
        expect(screen.getByAltText("A of spades")).toBeTruthy();
    });

    it("renders the back when face down", () => {
        render(<PlayingCard code="AS" faceDown />);
        expect(screen.getByTestId("card-back")).toBeTruthy();
    });

    it("renders nothing for an unparseable code", () => {
        const { container } = render(<PlayingCard code="not-a-card" />);
        expect(container.firstChild).toBeNull();
    });
});
