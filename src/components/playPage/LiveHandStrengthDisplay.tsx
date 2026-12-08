import React, { useState, useEffect } from "react";
import { useCardsForHandStrength } from "../../hooks/player/useCardsForHandStrength";
import { usePlayerSeatInfo } from "../../hooks/player/usePlayerSeatInfo";
import { getViewportMode } from "../../config/stageGeometry";

const LiveHandStrengthDisplay: React.FC = () => {
    const { currentUserSeat } = usePlayerSeatInfo();
    const handStrength = useCardsForHandStrength(currentUserSeat);
    const [viewportMode, setViewportMode] = useState(getViewportMode());

    useEffect(() => {
        const handleResize = () => setViewportMode(getViewportMode());
        window.addEventListener("resize", handleResize);
        window.addEventListener("orientationchange", handleResize);
        return () => {
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("orientationchange", handleResize);
        };
    }, []);

    if (!handStrength) {
        return null;
    }

    // Desktop: on the bottom row in the right-hand corner, level with the chat and
    // turn pills on the left (38px up, Dan 12-08); the action buttons sit in the
    // middle, clear of it. On phones the on-demand action bar spans the screen and
    // measures 161px once it is showing bet sizing, so this bubble sits above it
    // (the bar's height + 8px, plus the home indicator the bar also pads for; #684).
    const isCompactMobile = viewportMode === "mobile-portrait" || viewportMode === "mobile-landscape";
    const bottomStyle = isCompactMobile ? { bottom: "calc(env(safe-area-inset-bottom) + 169px)" } : { bottom: "38px" };

    return (
        <div data-part="hand-strength" style={bottomStyle} className="fixed right-4 bg-black/80 backdrop-blur-sm p-3 rounded-lg border border-blue-500/20 shadow-lg z-50">
            <div className="flex flex-col items-end">
                <div className="text-white font-medium text-sm">{handStrength.descr}</div>
            </div>
        </div>
    );
};

export default LiveHandStrengthDisplay;
