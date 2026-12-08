import React from "react";
import { isNullish } from "@block52/ui-sdk/helpers";
import { PREFERRED_SEAT_SPOTS, spotPoint, type PreferredSeat } from "../../../../utils/preferredSeat";

interface PreferredSeatPickerProps {
    value: PreferredSeat;
    onChange: (seat: PreferredSeat) => void;
}

const SPOTS = Array.from({ length: PREFERRED_SEAT_SPOTS }, (_, spot) => spot);

/**
 * Preferred seat (ui#1032): a small table with nine spots. Tap the one you want
 * to always sit at; every table turns so your seat shows there. "Don't turn"
 * leaves the table as it is. Desktop only: phones always sit you at 6 o'clock.
 */
export const PreferredSeatPicker: React.FC<PreferredSeatPickerProps> = ({ value, onChange }) => (
    <div className="py-3 border-b border-white/10 last:border-0" data-testid="preferred-seat">
        <p className="text-white text-xs font-semibold leading-tight">Preferred seat</p>
        <p className="text-gray-400 text-[10px] mt-0.5 leading-snug">Pick where you always sit. Every table turns so you&apos;re there.</p>
        <div role="radiogroup" aria-label="Preferred seat" className="relative mx-auto mt-3 mb-1" style={{ width: 196, height: 104 }}>
            <div className="absolute rounded-full border border-violet-400/40 bg-violet-500/10" style={{ inset: "14px 18px" }} aria-hidden="true" />
            {SPOTS.map(spot => {
                const { x, y } = spotPoint(spot);
                const on = value === spot;
                return (
                    <button
                        key={spot}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={spot === 0 ? "Bottom (6 o'clock)" : `Seat spot ${spot + 1}`}
                        onClick={() => onChange(spot)}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full text-[9px] font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-violet-400 ${
                            on ? "h-7 w-7 bg-violet-500 text-white shadow-[0_0_10px_rgba(139,92,246,0.7)]" : "h-4 w-4 border border-white/30 bg-gray-700 hover:bg-violet-400/60"
                        }`}
                        style={{ left: `${8 + x * 84}%`, top: `${8 + y * 84}%` }}
                    >
                        {on ? "You" : ""}
                    </button>
                );
            })}
        </div>
        <div className="mt-1 flex justify-center">
            <button
                type="button"
                role="radio"
                aria-checked={isNullish(value)}
                onClick={() => onChange(null)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    isNullish(value) ? "bg-violet-500 text-white" : "bg-gray-700/70 text-gray-300 hover:text-white"
                }`}
            >
                Don&apos;t turn the table
            </button>
        </div>
    </div>
);

export default PreferredSeatPicker;
