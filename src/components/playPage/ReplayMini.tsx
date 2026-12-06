import React from "react";
import { FaExpandAlt, FaTimes } from "react-icons/fa";
import { MINI_REPLAY_PAGE, buildMiniReplayUrl, miniReplayScale } from "../../utils/miniReplay";
import { buildHandShareUrl } from "../../utils/handReplay";
import styles from "./ReplayMini.module.css";

/** The mini window's width on the table, in px (desktop; phones use a narrower one). */
const WIDTH = { desktop: 400, phone: 300 } as const;

interface ReplayMiniProps {
    tableId: string;
    handNumber: number;
    phone: boolean;
    onClose: () => void;
}

/**
 * Mini replay (ui#1033): the last hand, replaying in a small window in the
 * table's top-left corner while you keep playing. It is the normal replay page
 * in a frame (`mini=1` hides its top bar; its controls show on hover). Expand
 * opens it in its own tab and closes this; × closes it.
 */
export const ReplayMini: React.FC<ReplayMiniProps> = ({ tableId, handNumber, phone, onClose }) => {
    const width = phone ? WIDTH.phone : WIDTH.desktop;
    const scale = miniReplayScale(width);
    const expand = () => {
        window.open(buildHandShareUrl(window.location.origin, tableId, handNumber), "_blank", "noopener");
        onClose();
    };

    return (
        <div className={`${styles.mini} ${phone ? styles.phone : ""}`} style={{ width, height: MINI_REPLAY_PAGE.height * scale }} data-testid="replay-mini">
            <iframe
                title={`Replay of hand ${handNumber}`}
                src={buildMiniReplayUrl(window.location.origin, tableId, handNumber)}
                className={styles.frame}
                style={{ width: MINI_REPLAY_PAGE.width, height: MINI_REPLAY_PAGE.height, transform: `scale(${scale})` }}
            />
            <div className={styles.bar}>
                <span className={styles.label}>Hand #{handNumber}</span>
                <button type="button" onClick={expand} title="Open in a new tab" aria-label="Open the replay in a new tab">
                    <FaExpandAlt size={11} />
                </button>
                <button type="button" onClick={onClose} title="Close" aria-label="Close the replay">
                    <FaTimes size={11} />
                </button>
            </div>
        </div>
    );
};

/** The replay pill's icon: a play triangle inside a circular arrow (replay). */
export const ReplayIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
        <path d="M3 3.5v4.2h4.2" />
        <path d="M10 8.8v6.4l5.2-3.2z" fill="currentColor" stroke="none" />
    </svg>
);

export default ReplayMini;
