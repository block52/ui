/**
 * Quick chat shows its stickers a few at a time (ui#1035). Given how many are
 * on screen so far, the packs to draw and the stickers in each, in pack order;
 * a pack with none shown yet is left out (so its heading waits too).
 */
export const revealedPacks = <P extends { id: string }, S extends { pack: string }>(
    packs: readonly P[],
    stickers: readonly S[],
    shown: number
): Array<{ pack: P; stickers: S[] }> => {
    let left = Math.max(0, shown);
    const out: Array<{ pack: P; stickers: S[] }> = [];
    for (const pack of packs) {
        if (left <= 0) break;
        const inPack = stickers.filter(s => s.pack === pack.id).slice(0, left);
        left -= inPack.length;
        if (inPack.length > 0) out.push({ pack, stickers: inPack });
    }
    return out;
};
