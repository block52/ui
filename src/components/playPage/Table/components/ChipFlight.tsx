import * as React from "react";
import Chip from "../../common/Chip";
import { ANTE_FLIGHT_MS, screenScale, towardCentre } from "../../../../utils/chipMotion";

/** Where an ante starts and waits, relative to the bet spot (px). */
export interface AnteMove {
    from: { x: number; y: number };
    rest: { x: number; y: number };
}

interface ChipFlightProps {
    amount: string;
    isTournament: boolean;
    /** Where the chips start: the seat's bet spot (the bet group's own position style). */
    style: React.CSSProperties;
    /** An ante: slides out from the player, waits a beat, then glides into the pot. Omitted = a swept bet, straight in. */
    ante?: AnteMove;
    onDone: () => void;
}

/** Longest a flight may take before it's cleared regardless (a missed animationend can't leave chips behind). */
const MAX_FLIGHT_MS = 1200;

/**
 * Chips leaving a seat's bet spot for the pot (Dan's UI #4, #7): measures its
 * own spot against the pot pill (the felt's centre when there is none), flies
 * there and fades, then reports done. On a hidden table (multi-tabling) it has
 * no size and finishes at once.
 */
const ChipFlight: React.FC<ChipFlightProps> = ({ amount, isTournament, style, ante, onDone }) => {
    const ref = React.useRef<HTMLDivElement>(null);
    const [vector, setVector] = React.useState<{ dx: number; dy: number } | null>(null);

    React.useLayoutEffect(() => {
        const el = ref.current;
        const felt = el?.parentElement?.parentElement;
        const rect = el?.getBoundingClientRect();
        if (!el || !felt || !rect || rect.width === 0) {
            onDone();
            return;
        }
        // Into the pot pill itself, so the chips meet the number they add to.
        const pot = felt.querySelector<HTMLElement>(".pot-display, .pot-chips");
        const potRect = pot?.getBoundingClientRect();
        const target = potRect && potRect.width > 0 ? potRect : felt.getBoundingClientRect();
        const move = towardCentre(rect, target);
        const scale = screenScale(rect.width, el.offsetWidth);
        setVector({ dx: move.dx / scale, dy: move.dy / scale });
        // onDone is the parent's per-flight callback; measuring once is enough.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    React.useEffect(() => {
        const timer = setTimeout(onDone, (ante ? ANTE_FLIGHT_MS : 0) + MAX_FLIGHT_MS);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const flightStyle = React.useMemo(
        () =>
            ({
                "--chip-dx": `${vector?.dx ?? 0}px`,
                "--chip-dy": `${vector?.dy ?? 0}px`,
                ...(ante && {
                    "--chip-from-x": `${ante.from.x + ante.rest.x}px`,
                    "--chip-from-y": `${ante.from.y + ante.rest.y}px`,
                    "--chip-rest-x": `${ante.rest.x}px`,
                    "--chip-rest-y": `${ante.rest.y}px`,
                    "--chip-ante-ms": `${ANTE_FLIGHT_MS}ms`
                })
            }) as React.CSSProperties,
        [vector, ante]
    );
    const flying = ante ? "chip-to-pot chip-ante" : "chip-to-pot";

    return (
        <div className="chip-position chip-flight-spot" style={style} aria-hidden="true">
            <div ref={ref} className={vector ? flying : "chip-flight-measure"} style={flightStyle} onAnimationEnd={onDone}>
                <Chip amount={amount} isTournament={isTournament} />
            </div>
        </div>
    );
};

export default ChipFlight;
