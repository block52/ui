import React from "react";
import { formatUSDCToSimpleDollars, formatForSitAndGo, convertUSDCToNumber } from "@block52/poker-ui-core/utils/numberUtils";
import { decomposeAmount } from "@block52/poker-ui-core/utils/chipBreakdown";
import { getChipImageUrl } from "../../../utils/cardImages";
import { getChipSet } from "@block52/poker-ui-core/constants/chips";
import { useChipStyle } from "../../../context/GameSettingsContext";
import { useTableStyle } from "../../../context/TableStyleContext";
import { isThreeTableStyle, usesFlagshipLayout } from "../../../utils/tableStyle";
import { B52Chip } from "./B52Chip";
import { BadBeatChip } from "./BadBeatChip";
import { flatChipStack } from "../../../utils/badBeatChipColor";
import { flatChipLookFor } from "../../../utils/tableStyle";

/** Vertical offset per chip for same-denomination vertical stacking (px). */
const STACK_OFFSET_Y = 4;

/** Size of each chip image (px). */
const CHIP_SIZE = 28;
const CHIP_SIZE_MOBILE = 32;
/** How much bigger the Block52 flagship chips are drawn (px). */
const FLAGSHIP_CHIP_EXTRA = 6;
/** Chip and a Chair's sticker chips are drawn a size up again, so the value on each face reads (ui#40). */
const CHIPCHAIR_CHIP_EXTRA = 6;

type ChipProps = {
    amount: string | bigint;
    isTournament?: boolean;
    /** Caption centred under the amount (pot pills, ui#918), so the chip cluster can't cover it. */
    caption?: string;
};

/**
 * 2D cluster positions for each stack index.
 * Returns { x, y } offset in pixels relative to cluster origin (bottom-left).
 *
 * Layout patterns (like physical chip piles pushed together):
 *  1 stack:  centered
 *  2 stacks: side-by-side, second nudged up
 *  3 stacks: bottom-left, bottom-right, top-center (triangle)
 *  4+ stacks: 2-column grid, alternating rows
 */
function getClusterPosition(index: number, total: number, chipSize: number): { x: number; y: number } {
    // How much each pile overlaps its neighbor horizontally (~50% of chip)
    const hStep = chipSize * 0.50;
    // Vertical stagger between rows
    const vStep = chipSize * 0.35;

    if (total === 1) {
        return { x: 0, y: 0 };
    }

    if (total === 2) {
        // Side-by-side, second pile raised
        if (index === 0) return { x: 0, y: 0 };
        return { x: hStep, y: vStep };
    }

    if (total === 3) {
        // Triangle: two on bottom, one on top-center
        if (index === 0) return { x: 0, y: 0 };
        if (index === 1) return { x: hStep * 2, y: 0 };
        return { x: hStep, y: vStep };
    }

    // 4+ stacks: 2-column zigzag grid
    const col = index % 2;
    const row = Math.floor(index / 2);
    return {
        x: col * hStep + (row % 2 === 1 ? hStep * 0.5 : 0),
        y: row * vStep,
    };
}

/**
 * Calculate the bounding box of the 2D cluster.
 * @param maxVisibleCount tallest vertical stack across all denomination piles
 */
function getClusterBounds(count: number, chipSize: number, maxVisibleCount: number): { width: number; height: number } {
    if (count === 0) return { width: chipSize, height: chipSize };

    let maxX = 0;
    let maxY = 0;
    for (let i = 0; i < count; i++) {
        const pos = getClusterPosition(i, count, chipSize);
        maxX = Math.max(maxX, pos.x);
        maxY = Math.max(maxY, pos.y);
    }

    return {
        width: maxX + chipSize,
        height: maxY + chipSize + (maxVisibleCount - 1) * STACK_OFFSET_Y,
    };
}

const Chip: React.FC<ChipProps> = React.memo(({ amount, isTournament, caption }) => {
    const amountStr = amount ? amount.toString() : "0";

    // Format based on game type: raw chips for tournaments, USDC conversion for cash
    const formattedAmount = isTournament
        ? formatForSitAndGo(Number(amountStr))
        : formatUSDCToSimpleDollars(amountStr);

    // For chip decomposition, always use dollar value
    const dollarAmount = isTournament
        ? Number(amountStr)
        : convertUSDCToNumber(amountStr);

    // Cash games show $/¢ chips; SNG/tournaments show point chips, in the style
    // chosen in Settings (marble by default, or flat notched) (ui#842).
    const chipStyle = useChipStyle();
    // The Block52 flagship draws its own neon chips (same denominations, same breakdown).
    const tableStyle = useTableStyle();
    const flagship = usesFlagshipLayout(tableStyle);
    // a style that draws its own chips in one neat stack: Bad Beat's Broadcast set, Maison 52's, Chip and a Chair's (ui#36, #38, #40)
    const badBeat = isThreeTableStyle(tableStyle) || tableStyle === "chipchair";
    const allStacks = decomposeAmount(dollarAmount, getChipSet(chipStyle, !!isTournament));

    const isMobile = window.innerWidth <= 768 || window.innerHeight <= 500;
    // The flagship's neon chips are drawn a size up, so their faces read on a big screen.
    const chipSize = (isMobile ? CHIP_SIZE_MOBILE : CHIP_SIZE) + (flagship ? FLAGSHIP_CHIP_EXTRA : 0) + (tableStyle === "chipchair" ? CHIPCHAIR_CHIP_EXTRA : 0);

    const maxVisibleCount = Math.max(1, ...allStacks.map(s => s.visibleCount));
    // Bad Beat: one neat stack, as on its 3D table (ui#36)
    const bbStack = badBeat ? flatChipStack(allStacks, chipSize, STACK_OFFSET_Y, 3) : null;
    const bounds = bbStack ? { width: bbStack.width, height: bbStack.height } : getClusterBounds(allStacks.length, chipSize, maxVisibleCount);

    // How much of the cluster overlaps into the pill
    const chipInset = chipSize * 0.55;

    // How far left the cluster extends beyond the pill's left edge
    const overhang = Math.max(0, bounds.width - chipInset);

    return (
        <div
            className={`relative flex items-center rounded-full bg-[#00000054] ${
                isMobile ? "h-[36px] pr-[12px]" : "h-[32px] pr-[10px]"
            }`}
            style={{ marginLeft: `${overhang}px`, paddingLeft: `${chipInset + 2}px` }}
        >
            {/* Chip cluster — 2D arrangement */}
            <div
                className="absolute"
                style={{
                    right: "100%",
                    marginRight: `-${chipInset}px`,
                    width: `${bounds.width}px`,
                    height: `${bounds.height}px`,
                    top: "50%",
                    transform: "translateY(-50%)",
                }}
            >
                {bbStack?.chips.map((c, i) => (
                    <BadBeatChip key={`bb-${i}`} value={c.value} look={flatChipLookFor(tableStyle)} size={chipSize} style={{ left: `${c.left}px`, bottom: `${c.bottom}px`, zIndex: i }} />
                ))}
                {!bbStack && allStacks.map((stack, si) => {
                    const pos = getClusterPosition(si, allStacks.length, chipSize);
                    return Array.from({ length: stack.visibleCount }).map((_, ci) => flagship ? (
                        <B52Chip
                            key={`s${si}-c${ci}`}
                            value={stack.value}
                            isTournament={!!isTournament}
                            size={chipSize}
                            style={{ left: `${pos.x}px`, bottom: `${pos.y + ci * STACK_OFFSET_Y}px`, zIndex: si * 10 + ci }}
                        />
                    ) : (
                        <img
                            key={`s${si}-c${ci}`}
                            src={getChipImageUrl(stack.file)}
                            alt={isTournament ? `${stack.value} chip` : `$${stack.value} chip`}
                            style={{
                                position: "absolute",
                                left: `${pos.x}px`,
                                bottom: `${pos.y + ci * STACK_OFFSET_Y}px`,
                                width: `${chipSize}px`,
                                height: `${chipSize}px`,
                                zIndex: si * 10 + ci,
                            }}
                        />
                    ));
                })}
            </div>

            {/* Dollar amount label */}
            <span className={`relative text-[#dbd3d3] font-bold whitespace-nowrap ${
                isMobile ? "text-4xl" : "text-2xl"
            }`}>
                <span>{isTournament ? formattedAmount : `$${formattedAmount}`}</span>
                {caption && <span className="pot-pill-label chip-caption">{caption}</span>}
            </span>
        </div>
    );
});

export default Chip;
