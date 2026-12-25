import { createContext, useContext } from "react";

/**
 * Whether the table may show a hand's result yet. Live play always may; a replay
 * (full page or the mini window) only once playback reaches the hand's last step,
 * because it loads the hand's final state first (winnerBannerAllowed in utils/miniReplay).
 * Read by the winning seat's floating "+$" amount so it doesn't give the result away.
 */
export const ResultRevealContext = createContext<boolean>(true);

export const useResultReveal = (): boolean => useContext(ResultRevealContext);
