import { useEffect, useState } from "react";
import { useClubApi } from "../../context/ClubApiContext";

const EVERY_MS = 5 * 60_000;

/** Players seated across the network over the last day (one sample every 5 minutes), for the lobby's live line. Empty without a club service. */
export const useOnlineHistory = (): number[] => {
    const api = useClubApi();
    const [players, setPlayers] = useState<number[]>([]);
    useEffect(() => {
        if (!api) return;
        let on = true;
        const load = () =>
            api.getOnline(24).then(
                r => {
                    if (on) setPlayers(r.samples.map(s => s.players));
                },
                err => console.error("Couldn't load the players-online line:", err)
            );
        load();
        const timer = setInterval(load, EVERY_MS);
        return () => {
            on = false;
            clearInterval(timer);
        };
    }, [api]);
    return players;
};
