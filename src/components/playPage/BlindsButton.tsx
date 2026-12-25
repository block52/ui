/**
 * BlindsButton (ui#794)
 *
 * A "Blinds" button for SNG/tournament tables that opens the blind schedule in a
 * modal (the same one the QR code uses). Shows this game's whole blind schedule:
 * every level from the starting blinds to a dozen levels ahead (level · SB/BB · ante
 * when the structure has one · minutes), with the current level highlighted and a
 * countdown to the next. Hidden for cash games.
 *
 * The schedule comes from the table's own blind structure (or its doubling),
 * expanded level by level as the engine plays it (see buildBlindLadder).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { FaLayerGroup } from "react-icons/fa";
import { Modal } from "../common/Modal";
import { useBlindLevel } from "../../hooks/game/useBlindLevel";
import BlindSchedule from "./BlindSchedule";

interface BlindsButtonProps {
    /** Classes for the button, so each header styles it like its other buttons. */
    className: string;
    /** The button's text; "Blinds" when omitted. */
    children?: React.ReactNode;
}

const BlindsButton: React.FC<BlindsButtonProps> = ({ className, children }) => {
    const blindLevel = useBlindLevel();
    const [isOpen, setIsOpen] = useState(false);
    const currentRowRef = useRef<HTMLSpanElement>(null);

    const close = useCallback(() => setIsOpen(false), []);

    // Open on the level in play: past levels sit above it in the scrollable list.
    useEffect(() => {
        if (isOpen) currentRowRef.current?.scrollIntoView?.({ block: "nearest" });
    }, [isOpen]);

    // Cash games have fixed blinds — no structure to show (AC-1).
    if (!blindLevel.isActive) {
        return null;
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                className={className}
                aria-haspopup="dialog"
                title="Show blind structure"
                data-testid="blinds-panel-tab"
            >
                {children ?? "Blinds"}
            </button>

            <Modal isOpen={isOpen} onClose={close} title="Blinds" titleIcon={<FaLayerGroup size={16} />} widthClass="w-80" patternId="hexagons-blinds">
                <div role="dialog" aria-label="Blind structure" data-testid="blinds-panel" className="flex flex-col gap-3">
                    <BlindSchedule blindLevel={blindLevel} currentRowRef={currentRowRef} />
                    <button onClick={close} className="w-full py-2 rounded-lg bg-gray-700 text-white text-sm font-semibold hover:bg-gray-600 transition-colors">
                        Close
                    </button>
                </div>
            </Modal>
        </>
    );
};

export default BlindsButton;
