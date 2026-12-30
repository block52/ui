import React from "react";
import { parseCard, SUIT_NAMES } from "./parseCard";
import { getCardBackUrl, getCardImageUrl } from "./cardAssets";
import styles from "./PlayingCard.module.css";

export interface PlayingCardProps {
    /** Card code: "AS", "TD", "10d", "A♠" — anything parseCard accepts. */
    code: string;
    /** Render the card back instead of the face. */
    faceDown?: boolean;
    className?: string;
    style?: React.CSSProperties;
}

/**
 * A face-up card (or the b52 back), rendered from the bundled art — the exact
 * component the desktop table uses, extracted so both apps draw one card.
 * Width comes from the --b52-card-width CSS variable (56px default).
 */
export const PlayingCard: React.FC<PlayingCardProps> = ({ code, faceDown = false, className, style }) => {
    if (faceDown) {
        return (
            <img
                src={getCardBackUrl()}
                className={`${styles.card} ${className ?? ""}`}
                style={style}
                data-testid="card-back"
                alt="Face-down card"
                draggable={false}
            />
        );
    }

    const parsed = parseCard(code);
    if (parsed === null) return null;

    const file = `${parsed.rank === "10" ? "T" : parsed.rank}${parsed.suit}`;
    return (
        <img
            src={getCardImageUrl(file)}
            className={`${styles.card} ${className ?? ""}`}
            style={style}
            alt={`${parsed.rank} of ${SUIT_NAMES[parsed.suit]}`}
            draggable={false}
        />
    );
};
