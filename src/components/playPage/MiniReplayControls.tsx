import React from "react";
import { FaBackward, FaForward, FaPause, FaPlay, FaRegStar, FaStar, FaStepBackward, FaStepForward } from "react-icons/fa";
import { nextReplaySpeed } from "../../utils/miniReplay";
import { useFeltLogoCentre } from "../../hooks/game/useFeltLogoCentre";
import styles from "./MiniReplayControls.module.css";

export interface MiniReplayControlsProps {
    stepCount: number;
    position: number;
    isPlaying: boolean;
    speed: number;
    onTogglePlay: () => void;
    onStepBack: () => void;
    onStepForward: () => void;
    onSpeed: (speed: number) => void;
    onPrevHand: () => void;
    onNextHand: () => void;
    /** This hand is in the player's favourites. */
    isFavourite: boolean;
    onToggleFavourite: () => void;
}

/**
 * The mini replay's controls (ui#1033): bare icons on the felt, right over
 * the Block52 logo, shown only while the pointer is on the table (the logo
 * shows the rest of the time). Previous hand, step back, play / pause, step
 * forward, next hand, fast motion, and a star to save the hand to favourites.
 * No hand label, no bar.
 */
export const MiniReplayControls: React.FC<MiniReplayControlsProps> = ({
    stepCount,
    position,
    isPlaying,
    speed,
    onTogglePlay,
    onStepBack,
    onStepForward,
    onSpeed,
    onPrevHand,
    onNextHand,
    isFavourite,
    onToggleFavourite
}) => {
    const last = Math.max(0, stepCount - 1);
    const centre = useFeltLogoCentre(true);
    return (
        <div className={styles.controls} style={centre ? { left: centre.x, top: centre.y } : undefined} data-testid="mini-replay-controls">
            <button type="button" onClick={onPrevHand} title="Previous hand" aria-label="Previous hand">
                <FaStepBackward />
            </button>
            <button type="button" onClick={onStepBack} disabled={position <= 0} title="Rewind" aria-label="Rewind">
                <FaBackward />
            </button>
            <button type="button" className={styles.play} onClick={onTogglePlay} disabled={stepCount <= 0} title={isPlaying ? "Pause" : "Play"} aria-label={isPlaying ? "Pause" : "Play"}>
                {isPlaying ? <FaPause /> : <FaPlay />}
            </button>
            <button type="button" onClick={onStepForward} disabled={position >= last} title="Fast forward" aria-label="Fast forward">
                <FaForward />
            </button>
            <button type="button" onClick={onNextHand} title="Next hand" aria-label="Next hand">
                <FaStepForward />
            </button>
            <button type="button" className={styles.speed} onClick={() => onSpeed(nextReplaySpeed(speed))} title="Fast motion" aria-label={`Speed ${speed}×`}>
                {speed}×
            </button>
            <button
                type="button"
                className={isFavourite ? styles.starOn : undefined}
                onClick={onToggleFavourite}
                aria-pressed={isFavourite}
                title={isFavourite ? "Remove from favourites" : "Add to favourites"}
                aria-label={isFavourite ? "Remove from favourites" : "Add to favourites"}
            >
                {isFavourite ? <FaStar /> : <FaRegStar />}
            </button>
        </div>
    );
};

export default MiniReplayControls;
