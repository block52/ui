import b52CardBack from "../assets/cards/b52CardBack.svg";
import backLegacy from "../assets/cards/Back.svg";
import backCustom from "../assets/cards/BackCustom.svg";
import card2C from "../assets/cards/2C.svg";
import card2D from "../assets/cards/2D.svg";
import card2H from "../assets/cards/2H.svg";
import card2S from "../assets/cards/2S.svg";
import card3C from "../assets/cards/3C.svg";
import card3D from "../assets/cards/3D.svg";
import card3H from "../assets/cards/3H.svg";
import card3S from "../assets/cards/3S.svg";
import card4C from "../assets/cards/4C.svg";
import card4D from "../assets/cards/4D.svg";
import card4H from "../assets/cards/4H.svg";
import card4S from "../assets/cards/4S.svg";
import card5C from "../assets/cards/5C.svg";
import card5D from "../assets/cards/5D.svg";
import card5H from "../assets/cards/5H.svg";
import card5S from "../assets/cards/5S.svg";
import card6C from "../assets/cards/6C.svg";
import card6D from "../assets/cards/6D.svg";
import card6H from "../assets/cards/6H.svg";
import card6S from "../assets/cards/6S.svg";
import card7C from "../assets/cards/7C.svg";
import card7D from "../assets/cards/7D.svg";
import card7H from "../assets/cards/7H.svg";
import card7S from "../assets/cards/7S.svg";
import card8C from "../assets/cards/8C.svg";
import card8D from "../assets/cards/8D.svg";
import card8H from "../assets/cards/8H.svg";
import card8S from "../assets/cards/8S.svg";
import card9C from "../assets/cards/9C.svg";
import card9D from "../assets/cards/9D.svg";
import card9H from "../assets/cards/9H.svg";
import card9S from "../assets/cards/9S.svg";
import cardTC from "../assets/cards/TC.svg";
import cardTD from "../assets/cards/TD.svg";
import cardTH from "../assets/cards/TH.svg";
import cardTS from "../assets/cards/TS.svg";
import cardJC from "../assets/cards/JC.svg";
import cardJD from "../assets/cards/JD.svg";
import cardJH from "../assets/cards/JH.svg";
import cardJS from "../assets/cards/JS.svg";
import cardQC from "../assets/cards/QC.svg";
import cardQD from "../assets/cards/QD.svg";
import cardQH from "../assets/cards/QH.svg";
import cardQS from "../assets/cards/QS.svg";
import cardKC from "../assets/cards/KC.svg";
import cardKD from "../assets/cards/KD.svg";
import cardKH from "../assets/cards/KH.svg";
import cardKS from "../assets/cards/KS.svg";
import cardAC from "../assets/cards/AC.svg";
import cardAD from "../assets/cards/AD.svg";
import cardAH from "../assets/cards/AH.svg";
import cardAS from "../assets/cards/AS.svg";

/** Every card code the deck can deal, "2C" through "AS" (ten is "T"). */
export const CARD_CODES = ["2C", "2D", "2H", "2S", "3C", "3D", "3H", "3S", "4C", "4D", "4H", "4S", "5C", "5D", "5H", "5S", "6C", "6D", "6H", "6S", "7C", "7D", "7H", "7S", "8C", "8D", "8H", "8S", "9C", "9D", "9H", "9S", "TC", "TD", "TH", "TS", "JC", "JD", "JH", "JS", "QC", "QD", "QH", "QS", "KC", "KD", "KH", "KS", "AC", "AD", "AH", "AS"] as const;

export type CardCode = (typeof CARD_CODES)[number];

const CARD_IMAGES: Record<string, string> = {
    "2C": card2C,
    "2D": card2D,
    "2H": card2H,
    "2S": card2S,
    "3C": card3C,
    "3D": card3D,
    "3H": card3H,
    "3S": card3S,
    "4C": card4C,
    "4D": card4D,
    "4H": card4H,
    "4S": card4S,
    "5C": card5C,
    "5D": card5D,
    "5H": card5H,
    "5S": card5S,
    "6C": card6C,
    "6D": card6D,
    "6H": card6H,
    "6S": card6S,
    "7C": card7C,
    "7D": card7D,
    "7H": card7H,
    "7S": card7S,
    "8C": card8C,
    "8D": card8D,
    "8H": card8H,
    "8S": card8S,
    "9C": card9C,
    "9D": card9D,
    "9H": card9H,
    "9S": card9S,
    "TC": cardTC,
    "TD": cardTD,
    "TH": cardTH,
    "TS": cardTS,
    "JC": cardJC,
    "JD": cardJD,
    "JH": cardJH,
    "JS": cardJS,
    "QC": cardQC,
    "QD": cardQD,
    "QH": cardQH,
    "QS": cardQS,
    "KC": cardKC,
    "KD": cardKD,
    "KH": cardKH,
    "KS": cardKS,
    "AC": cardAC,
    "AD": cardAD,
    "AH": cardAH,
    "AS": cardAS
};

/**
 * The bundled card-back styles. "default" and "block52" are the b52 back both
 * apps ship; "legacy" and "custom" are the web's alternates. Anything else is
 * passed through as a URL, so apps can point at club branding or a CDN back.
 */
export type CardBackStyle = "default" | "block52" | "legacy" | "custom" | string;

/** The bundled URL for a card face; empty, "??" or unknown codes get the default back. */
export function getCardImageUrl(cardCode: string): string {
    if (!cardCode || cardCode === "??") {
        return b52CardBack;
    }
    return CARD_IMAGES[cardCode.toUpperCase()] ?? b52CardBack;
}

/** The URL for a card back: a bundled style, or any other string passed through as a URL. */
export function getCardBackUrl(style?: CardBackStyle): string {
    if (!style || style === "default" || style === "block52") {
        return b52CardBack;
    }
    if (style === "legacy") {
        return backLegacy;
    }
    if (style === "custom") {
        return backCustom;
    }
    return style;
}
