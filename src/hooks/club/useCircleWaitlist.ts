import { useCallback, useEffect, useState } from "react";
import { useClubApi } from "../../context/ClubApiContext";
import { httpErrorMessage } from "../../apis/HTTPClient";
import { getCosmosAddress, getCosmosMnemonic } from "../../utils/cosmos/storage";
import { changeWaitlist, type WaitlistState } from "../../utils/clubService";
import { useTableClubs } from "./useTableClubs";
import { hasValue } from "../../utils/guards";
import { t } from "../../i18n";

export interface CircleWaitlist {
    /** The table is a Circle's and the Circle runs a waitlist; null while loading or when there's none. */
    state: WaitlistState | null;
    busy: boolean;
    error: string | null;
    /** Join if not waiting, leave if waiting. */
    toggle: () => Promise<void>;
}

/**
 * A full Circle table's waitlist for the signed-in wallet (block52-club games.waitlist).
 * Polls every 20 seconds while open; the "your seat is ready" alert itself comes
 * through ClubNotifier like every other Circle notification.
 */
export const useCircleWaitlist = (gameId: string, active: boolean): CircleWaitlist => {
    const api = useClubApi();
    const clubs = useTableClubs();
    const handle = clubs[gameId]?.handle;
    const address = getCosmosAddress();
    const [state, setState] = useState<WaitlistState | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!api || !hasValue(handle) || !hasValue(address)) return;
        try {
            setState(await api.getWaitlist(handle, gameId, address));
        } catch (err) {
            console.error("Couldn't read the waitlist:", err);
        }
    }, [api, handle, gameId, address]);

    useEffect(() => {
        if (!active) return;
        load();
        const timer = setInterval(load, 20_000);
        return () => clearInterval(timer);
    }, [active, load]);

    const toggle = useCallback(async () => {
        const mnemonic = getCosmosMnemonic();
        if (!api || !hasValue(handle) || !hasValue(address) || !hasValue(mnemonic) || !hasValue(state)) return;
        setBusy(true);
        setError(null);
        try {
            await changeWaitlist(api, handle, mnemonic, address, gameId, hasValue(state.position) ? "leave" : "join");
            await load();
        } catch (err) {
            console.error("Couldn't change the waitlist:", err);
            setError(httpErrorMessage(err, t("club.tryAgain")));
        } finally {
            setBusy(false);
        }
    }, [api, handle, address, state, gameId, load]);

    return { state: state?.enabled ? state : null, busy, error, toggle };
};
