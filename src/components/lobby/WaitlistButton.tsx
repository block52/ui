import React from "react";
import { useCircleWaitlist } from "../../hooks/club/useCircleWaitlist";
import { waitlistText } from "../../utils/clubService";
import { useLanguage } from "../../i18n/useLanguage";
import { hasValue } from "../../utils/guards";
import styles from "./Lobby.module.css";

/**
 * WaitlistButton — on a full Circle cash table: join or leave the Circle's
 * waitlist (block52-club games.waitlist), and where the player is in line.
 * Shows nothing when the table isn't a Circle's or the Circle has no waitlist.
 */
const WaitlistButton: React.FC<{ gameId: string }> = ({ gameId }) => {
    const { t } = useLanguage();
    const { state, busy, error, toggle } = useCircleWaitlist(gameId, true);
    if (!hasValue(state)) return null;
    const waiting = hasValue(state.position);
    return (
        <div className={styles.waitlist}>
            <button type="button" className={`${styles.btn} ${styles.btnXl} ${waiting ? styles.btnGhost : styles.btnGrad}`} disabled={busy} onClick={toggle}>
                {waiting ? t("lobby.waitlistLeave") : t("lobby.waitlistJoin")}
            </button>
            <span className={styles.waitlistLine} role="status">
                {error ?? waitlistText(state)}
            </span>
        </div>
    );
};

export default WaitlistButton;
