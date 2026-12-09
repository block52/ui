import * as React from "react";
import { usePlayerChipData } from "../../../../hooks/player/usePlayerChipData";
import { type BetSide, dealerSideFor } from "../../../../config/stageGeometry";
import Chip from "../../common/Chip";
import DealerButtonDisplay from "./DealerButtonDisplay";
import ChipFlight, { type AnteMove } from "./ChipFlight";
import { hasValue, isEmpty } from "@block52/ui-sdk/helpers";
import { useGameEvents } from "../../../../hooks/game/useGameEvents";
import { anteRest, antesFor, chipChange, slideStart } from "../../../../utils/chipMotion";
import { prefersReducedMotion } from "../../../../utils/motion";
import { useBlindHeldForAntes } from "../../../../hooks/animations/useBlindHeldForAntes";

interface Flight {
    id: number;
    amount: string;
    ante?: AnteMove;
}

let nextFlightId = 1;

interface PlayerChipDisplayProps {
    seatIndex: number;
    left: string;
    bottom: string;
    /** When set, the bet group is centred on (left, top) instead of anchored by bottom. */
    top?: string;
    /** The seat's felt edge; picks which side of the bet the dealer button goes on. */
    side?: BetSide;
    /** This seat holds the dealer button: draw it beside the bet (ui#835). */
    isDealer?: boolean;
    isTournament: boolean;
}

/**
 * Single-seat bet group: the chip pill and, for the button seat, the dealer
 * button beside it. Chips slide out from the player when the bet grows (Dan's
 * UI #3), fly into the pot when the round's bets are cleared (#4), and an ante
 * slides out, waits a beat beside any blind and glides into the pot (#7). Reduced motion: no movement. Subscribes per-seat to usePlayerChipData so a WS update
 * affecting one seat re-renders only that seat's chip (#424). Memoized so
 * prop-stable parent re-renders skip when this seat's chip amount and
 * position haven't changed.
 */
const PlayerChipDisplay: React.FC<PlayerChipDisplayProps> = React.memo(({ seatIndex, left, bottom, top, side, isDealer = false, isTournament }) => {
    const { chipAmount: liveAmount, collecting } = usePlayerChipData(seatIndex);
    // Antes go first: the blind stays off the felt until the antes are in the pot (Dan, 12-08).
    const blindHeld = useBlindHeldForAntes(seatIndex);
    const chipAmount = blindHeld ? "0" : liveAmount;
    const hasBet = !!chipAmount && chipAmount !== "0";
    const playerActed = useGameEvents("playerActed");

    const previousAmount = React.useRef(chipAmount);
    // The closing bets were just collected into the pot (useClosingBetPresentation): they already
    // moved there, so clearing them is not swept a second time.
    const collected = React.useRef(false);
    React.useEffect(() => {
        if (collecting) collected.current = true;
    }, [collecting]);
    const [slideCount, setSlideCount] = React.useState(0);
    const [flights, setFlights] = React.useState<Flight[]>([]);
    const addFlight = React.useCallback((amount: string, ante?: AnteMove) => setFlights(list => [...list, { id: nextFlightId++, amount, ante }]), []);
    const endFlight = React.useCallback((id: number) => setFlights(list => list.filter(f => f.id !== id)), []);

    // The bet grew: slide in. It was cleared: fly what was there into the pot.
    React.useEffect(() => {
        const before = previousAmount.current;
        previousAmount.current = chipAmount;
        const wasCollected = collected.current;
        collected.current = false;
        if (prefersReducedMotion()) return;
        const change = chipChange(before, chipAmount);
        if (change === "slideIn") setSlideCount(n => n + 1);
        if (change === "sweep" && !wasCollected) addFlight(before);
    }, [chipAmount, addFlight]);

    // Antes never sit as a bet: each slides out to the bet spot (beside the blind, when this
    // seat posted one), waits a beat, then glides into the pot.
    const hasBetNow = React.useRef(hasBet);
    hasBetNow.current = hasBet;
    React.useEffect(() => {
        if (prefersReducedMotion()) return;
        const antes = antesFor(seatIndex, playerActed.map(e => e.action));
        if (isEmpty(antes)) return;
        const move: AnteMove = { from: slideStart(side), rest: anteRest(side, hasBetNow.current) };
        for (const amount of antes) addFlight(amount, move);
        // the seat's side is read when the antes arrive; a later layout change doesn't replay them
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playerActed, seatIndex, addFlight]);
    const centered = hasValue(top);
    const collectDir = side === "top" ? "down" : side === "bottom" ? "up" : side === "left" ? "right" : "left";
    const style = React.useMemo(
        () => ({
            left,
            bottom: centered ? undefined : bottom,
            top,
            transform: centered ? "translate(-50%, -50%)" : undefined
        }),
        [left, bottom, top, centered]
    );
    const start = slideStart(side);
    const slideStyle = React.useMemo(() => ({ "--chip-from-x": `${start.x}px`, "--chip-from-y": `${start.y}px` }) as React.CSSProperties, [start.x, start.y]);

    const flying = flights.map(f => (
        <ChipFlight key={f.id} amount={f.amount} isTournament={isTournament} style={style} ante={f.ante} onDone={() => endFlight(f.id)} />
    ));
    // The flights stay in the same place in the tree whether or not a bet shows, so a blind
    // appearing mid-flight (antes go first) doesn't restart an ante that is still flying.
    if (!hasBet && !isDealer) return flying.length ? <>{null}{flying}</> : null;
    return (
        <>
            <div className="chip-position" data-side={side} data-collecting={collecting ? "true" : "false"} style={style}>
                {/* With no bet, an empty box keeps the bet's footprint so the button sits where it would beside chips. */}
                {hasBet ? (
                    <div className={collecting ? "chip-collecting" : undefined} data-collect-dir={collectDir}>
                        <span key={slideCount} className={slideCount > 0 ? "chip-slide-in" : undefined} style={slideStyle}>
                            <Chip amount={chipAmount} isTournament={isTournament} />
                        </span>
                    </div>
                ) : (
                    <span className="bet-group-empty" />
                )}
                {isDealer && <DealerButtonDisplay side={dealerSideFor(side)} />}
            </div>
            {flying}
        </>
    );
});

PlayerChipDisplay.displayName = "PlayerChipDisplay";

export default PlayerChipDisplay;
