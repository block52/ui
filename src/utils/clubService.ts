import { signChallenge } from "./clubLogin";
import type { ClubLook } from "./clubLook";
import { hasContent, hasElements, hasValue, isString } from "./guards";
import { t } from "../i18n";

/** A club as the lobby sees it (the club service's /public/clubs/:handle). */
export interface PublicClub {
    handle: string;
    name: string;
    tagline: string;
    joining: "open" | "approval" | "invite";
    kyc: string;
    mainTablesKyc?: string;
    members: number;
    union: string | null;
    tables: PublicClubTable[];
    look?: Partial<ClubLook>;
}

export interface PublicClubTable {
    gameId: string;
    name: string | null;
    format: string;
    variant: string;
    smallBlind: number;
    bigBlind: number;
    players: number;
    maxPlayers: number;
}

/** "restricted": the public route won't say why (self-exclusion and suspension stay private). */
export type MembershipStatus = "active" | "pending" | "restricted" | null;

/** What a player reads before joining: /public/clubs/:handle/terms. */
export interface ClubTerms {
    terms: { version: number; hash: string; body: string; publishedAt: string } | null;
    termsUrl: string | null;
    privacyUrl: string | null;
    licence: string | null;
    houseRulesAccept: boolean;
    houseRules: { title: string; rules: string[] }[];
    support: { hours: string; channels: string[] };
}

export interface JoinChoices {
    referredBy?: string;
    inviteCode?: string;
    country?: string;
    acceptedTerms: boolean;
    acceptedHouseRules: boolean;
}

/**
 * The Circle's tagline (Settings → Circle profile), shown under its name in the
 * lobby; null when it has none or the club API is older and doesn't send one.
 */
export const circleTagline = (club: { tagline?: string } | undefined): string | null => {
    const line = (club?.tagline ?? "").trim();
    return hasContent(line) ? line : null;
};

/**
 * The house rules a player reads before joining: the ones written from the
 * Circle's settings and the Circle's own ("Our own rules"). Shown whenever the
 * Circle has any, whether or not it asks players to tick that they accept them.
 */
export const houseRulesToRead = (info: Pick<ClubTerms, "houseRules"> | null): ClubTerms["houseRules"] =>
    (info?.houseRules ?? []).map(g => ({ title: g.title, rules: g.rules.filter(hasContent) })).filter(g => hasElements(g.rules));

/** Whether the join button can be pressed: everything the club asks for has been ticked. */
export const canSubmitJoin = (info: ClubTerms | null, choices: Pick<JoinChoices, "acceptedTerms" | "acceptedHouseRules">): boolean =>
    !!info && (!info.terms || choices.acceptedTerms) && (!info.houseRulesAccept || choices.acceptedHouseRules);

/** How a club takes new members, in a sentence. */
export const joiningText = (joining: PublicClub["joining"]): string =>
    ({ open: t("club.joinOpen"), approval: t("club.joinApproval"), invite: t("club.joinInvite") })[joining];

/** The join button's label; invite-only clubs have no button until there's a code. */
export const joinButtonLabel = (joining: PublicClub["joining"], inviteCode = ""): string | null => (inviteCode.trim() ? t("club.joinWithCode") : joining === "open" ? t("club.joinClub") : joining === "approval" ? t("club.askToJoin") : null);

/** What a player's membership means, for the club page. */
export const membershipText = (status: Exclude<MembershipStatus, null>): string =>
    ({
        active: t("club.statusActive"),
        pending: t("club.statusPending"),
        restricted: t("club.statusRestricted")
    })[status];

/** "$0.01/$0.02" for cash (dollars), "100/200" chips otherwise; plus the variant and format. */
export const tableSummary = (table: PublicClubTable): string => {
    const blinds = table.format === "cash" ? `$${table.smallBlind}/$${table.bigBlind}` : `${table.smallBlind}/${table.bigBlind}`;
    const variant = table.variant === "omaha" ? t("club.omaha") : t("club.holdem");
    const format = table.format === "cash" ? t("club.cash") : table.format === "sit-and-go" ? t("club.sitAndGo") : t("club.tournament");
    return `${variant} · ${format} · ${blinds} · ${t("club.seated", { players: table.players, max: table.maxPlayers })}`;
};

/** The calls joinClub needs from the club API (ClubApi), so it can be tested with a fake. */
export interface JoinApi {
    getJoinChallenge: (address: string, club: string) => Promise<{ nonce: string; text: string }>;
    join: (body: { address: string; club: string; nonce: string; signature: string; pubkey: string; nickname?: string; inviteCode?: string; country?: string; acceptTerms?: number; acceptHouseRules?: boolean; referredBy?: string }) => Promise<unknown>;
}

export interface JoinResult {
    status: MembershipStatus;
    already?: boolean;
    welcome?: string;
}

/**
 * Asks to join a club: the wallet signs a one-time "join @club" message, so
 * nobody can join for someone else. When the club has terms, that message
 * names their fingerprint, so signing it is the acceptance.
 */
export async function joinClub(api: JoinApi, handle: string, mnemonic: string, address: string, choices?: Partial<JoinChoices> & { termsVersion?: number }): Promise<JoinResult> {
    const ch = await api.getJoinChallenge(address, handle);
    const signed = await signChallenge(mnemonic, ch.text);
    if (signed.address !== address) throw new Error(t("club.walletMismatch"));
    const code = choices?.inviteCode?.trim();
    const country = choices?.country?.trim();
    return (await api.join({
        address,
        club: handle,
        nonce: ch.nonce,
        signature: signed.signature,
        pubkey: signed.pubkey,
        ...(code ? { inviteCode: code } : {}),
        ...(country ? { country } : {}),
        ...(choices?.acceptedTerms && hasValue(choices.termsVersion) ? { acceptTerms: choices.termsVersion } : {}),
        ...(choices?.acceptedHouseRules ? { acceptHouseRules: true } : {}),
        ...(choices?.referredBy ? { referredBy: choices.referredBy } : {})
    })) as JoinResult;
}

export interface KycDetails {
    fullName: string;
    birthDate: string;
    country: string;
}

/** The calls submitKyc needs from the club API. */
export interface KycApi {
    getKycChallenge: (address: string, club: string) => Promise<{ nonce: string; text: string }>;
    submitKyc: (body: KycDetails & { address: string; club: string; nonce: string; signature: string; pubkey: string }) => Promise<unknown>;
}

/** Whether this club asks its players for an identity check. */
export const clubAsksForKyc = (club: Pick<PublicClub, "kyc" | "mainTablesKyc">): boolean => club.kyc !== "none" || (!!club.mainTablesKyc && club.mainTablesKyc !== "none");

/** Sends a member's details for the club to review, signed by their wallet. */
export async function submitKyc(api: KycApi, handle: string, mnemonic: string, address: string, details: KycDetails): Promise<void> {
    const ch = await api.getKycChallenge(address, handle);
    const signed = await signChallenge(mnemonic, ch.text);
    if (signed.address !== address) throw new Error(t("club.walletMismatch"));
    await api.submitKyc({ ...details, address, club: handle, nonce: ch.nonce, signature: signed.signature, pubkey: signed.pubkey });
}

/** The calls seatRefusal needs from the club API. */
export interface SeatApi {
    getTableClubs: () => Promise<{ tables: Record<string, { handle: string; name: string }> }>;
    canSit: (handle: string, address: string, gameId: string, amount?: number) => Promise<{ allowed: boolean; reason?: string; depositLeft?: number }>;
    getSeatChallenge: (address: string, club: string) => Promise<{ nonce: string; text: string }>;
    checkSeat: (body: { address: string; club: string; gameId: string; nonce: string; signature: string; pubkey: string; lat?: number; lon?: number }) => Promise<{ allowed: boolean; reason?: string; locationNeeded?: boolean }>;
    checkSeatAsAccount: (token: string, body: { club: string; gameId: string; lat?: number; lon?: number }) => Promise<{ allowed: boolean; reason?: string; locationNeeded?: boolean }>;
}

/** How a player proves who they are for the seat check: a wallet's seed phrase signs, a club account sends its player token. */
export type SeatProof = string | { accountToken: string } | null | undefined;

/** The proof to send: a signed-in club account's player token wins over any seed phrase (block52-club#59). */
export const seatProofFrom = (account: { token: string } | null, mnemonic: string | null): SeatProof => (account ? { accountToken: account.token } : mnemonic);

/** How the lobby asks for a player's location. Null if they say no or it can't be found. */
export type GetLocation = () => Promise<{ lat: number; lon: number } | null>;

export const browserLocation: GetLocation = () =>
    new Promise(resolve => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
            p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
            () => resolve(null),
            { timeout: 10_000, maximumAge: 300_000 }
        );
    });

/**
 * Why this wallet can't sit at this table, or null if it can. Tables outside a
 * club have no rules here. If the club service can't be reached, this doesn't
 * stop anyone sitting: it's the lobby being helpful, and the chain has the
 * final say once x/club is live.
 */
export async function seatRefusal(api: SeatApi | null, gameId: string | undefined, address: string | null | undefined, proof?: SeatProof, getLocation: GetLocation = browserLocation): Promise<string | null> {
    if (!api || !gameId || !address) return null;
    try {
        const club = (await api.getTableClubs()).tables[gameId];
        if (!club) return null;
        const answer = await api.canSit(club.handle, address, gameId);
        if (!answer.allowed) return answer.reason ?? t("club.seatRefused");
        if (!proof) return null;
        // Same network or place at this table. Location is only asked for if the club needs it.
        const ask = async (where?: { lat: number; lon: number }) => {
            if (!isString(proof)) return api.checkSeatAsAccount(proof.accountToken, { club: club.handle, gameId, ...where });
            const ch = await api.getSeatChallenge(address, club.handle);
            const signed = await signChallenge(proof, ch.text);
            return api.checkSeat({ address, club: club.handle, gameId, nonce: ch.nonce, signature: signed.signature, pubkey: signed.pubkey, ...where });
        };
        let seat = await ask();
        if (!seat.allowed && seat.locationNeeded) {
            const where = await getLocation();
            if (!where) return seat.reason ?? t("club.locationNeeded");
            seat = await ask(where);
        }
        return seat.allowed ? null : (seat.reason ?? t("club.seatRefused"));
    } catch (err) {
        console.error("Couldn't check the club's seat rules:", err);
        return null;
    }
}

/**
 * Why this buy-in or top-up would break the player's daily deposit limit at
 * the table's club (block52-club#13), or null if it wouldn't. The club service
 * adds up what they put on its tables in the last 24 hours, from the chain.
 * Like seatRefusal, a club service that can't be reached doesn't stop play.
 */
export async function depositRefusal(api: Pick<SeatApi, "getTableClubs" | "canSit"> | null, gameId: string | undefined, address: string | null | undefined, dollars: number): Promise<string | null> {
    if (!api || !gameId || !address) return null;
    try {
        const club = (await api.getTableClubs()).tables[gameId];
        if (!club) return null;
        const answer = await api.canSit(club.handle, address, gameId, dollars);
        return answer.allowed ? null : (answer.reason ?? t("club.depositRefused"));
    } catch (err) {
        console.error("Couldn't check the club's deposit limit:", err);
        return null;
    }
}

/** A leaderboard or rake race now, for the club page: names and places only. */
export interface ClubRace {
    race: "leaderboard" | "rake-race";
    pool: number;
    ends: string;
    top: { rank: number; nickname: string }[];
}

/** A goal a club pays for. */
export interface ClubMission {
    id: string;
    name: string;
    reward: number;
    length: string;
}

/** A link to send a friend, so both get the club's referral bonus. */
export const referralLink = (origin: string, handle: string, address: string): string => `${origin}/club/${encodeURIComponent(handle)}?ref=${encodeURIComponent(address)}`;

/** A bonus a club offers: /public/clubs/:handle/offers. */
export interface ClubOffer {
    id: string;
    name: string;
    matchPct: number;
    maxBonus: number;
    minDeposit: number;
    rakePerDollar: number;
    expiryDays: number;
}

/** A bonus in a sentence, for the club page. */
export const offerText = (o: ClubOffer): string => {
    const amount = o.matchPct > 0 ? `${t("club.offerMatch", { pct: o.matchPct, max: o.maxBonus })}${o.minDeposit > 0 ? t("club.offerFrom", { min: o.minDeposit }) : ""}` : `$${o.maxBonus}`;
    return t("club.offerUnlock", { amount, rake: o.rakePerDollar, days: o.expiryDays });
};

/** The calls claimBonus needs from the club API. */
export interface ClaimApi {
    getClaimChallenge: (address: string, club: string, offerId: string) => Promise<{ nonce: string; text: string }>;
    claimBonus: (body: { address: string; club: string; offerId: string; nonce: string; signature: string; pubkey: string }) => Promise<unknown>;
}

/** Asks the club for a bonus, signed by the player's wallet. Staff decide. */
export async function claimBonus(api: ClaimApi, handle: string, mnemonic: string, address: string, offerId: string): Promise<void> {
    const ch = await api.getClaimChallenge(address, handle, offerId);
    const signed = await signChallenge(mnemonic, ch.text);
    if (signed.address !== address) throw new Error(t("club.walletMismatch"));
    await api.claimBonus({ address, club: handle, offerId, nonce: ch.nonce, signature: signed.signature, pubkey: signed.pubkey });
}

/** Something a club is telling a player who opted in. */
export interface ClubNotification {
    key: string;
    title: string;
    body: string;
    created_at: string;
}

/** The ones not shown yet, oldest first, so the lobby never repeats one. */
export const newNotifications = (all: ClubNotification[], shown: ReadonlySet<string>): ClubNotification[] => all.filter(n => !shown.has(n.key)).reverse();

export interface ReminderChoice {
    tournaments: boolean;
    tables?: boolean;
    messages?: boolean;
    telegramChat?: string;
}

/** The calls saveNotifications needs from the club API. */
export interface NotificationApi {
    getNotificationChallenge: (address: string, club: string) => Promise<{ nonce: string; text: string }>;
    saveNotifications: (body: { address: string; club: string; nonce: string; signature: string; pubkey: string; tournaments: boolean; tables?: boolean; messages?: boolean; telegramChat?: string }) => Promise<unknown>;
}

/** Saves what a player wants to hear about, signed by their wallet so nobody can sign them up. */
export async function saveNotifications(api: NotificationApi, handle: string, mnemonic: string, address: string, choice: ReminderChoice): Promise<void> {
    const ch = await api.getNotificationChallenge(address, handle);
    const signed = await signChallenge(mnemonic, ch.text);
    if (signed.address !== address) throw new Error(t("club.walletMismatch"));
    await api.saveNotifications({ address, club: handle, nonce: ch.nonce, signature: signed.signature, pubkey: signed.pubkey, ...choice });
}

/** A club's public proof page (/public/clubs/:handle/proof): numbers anyone can check on chain, never a player. */
export interface ClubProof {
    club: { handle: string; name: string };
    demo: boolean;
    months: { month: string; hands: number; rake: number; paidOut: number; byKind: Record<string, number> }[];
    payouts: { day: string; kind: string; amount: number; txHash: string }[];
    totals: { hands: number; rake: number; paidOut: number; paidOutPct: number };
}

export const payoutLabel = (kind: string): string => ({ rakeback: t("club.payoutRakeback"), "agent-payout": t("club.payoutAgent"), bonus: t("club.payoutBonus"), "union-settlement": t("club.payoutUnion") })[kind] ?? kind;

/** What a player can ask for to protect themselves (block52-club#13). */
export type ProtectionRequest = { action: "view" } | { action: "limit"; depositPerDay: number | null } | { action: "loss-limit"; lossPerDay: number | null } | { action: "cool-off"; days: number } | { action: "exclude"; months: number | "permanent" };

export interface ProtectionState {
    status: string;
    until: string | null;
    chosenByYou: boolean;
    depositLimit: { club: number | null; yours: number | null; counts: number | null; waiting: { depositPerDay: number | null; from: string } | null };
    /** The player's own daily loss limit (older services don't send it). */
    lossLimit?: { yours: number | null; waiting: { lossPerDay: number | null; from: string } | null };
    /** The lengths this Circle offers (block52-club rg.coolOffOptions, rg.selfExclusionMonths). Older club services don't send it. */
    choices?: ProtectionChoices;
}

export interface ProtectionChoices {
    coolOffDays: number[];
    excludeMonths: number[];
}

/** The usual lengths, for a club service that doesn't send its own. */
export const DEFAULT_PROTECTION_CHOICES: ProtectionChoices = { coolOffDays: [1, 7, 30], excludeMonths: [6, 12, 60] };

/** The Circle's lengths, or the usual ones. */
export const protectionChoices = (state: Pick<ProtectionState, "choices"> | null): ProtectionChoices =>
    hasValue(state?.choices) && hasElements(state.choices.coolOffDays) && hasElements(state.choices.excludeMonths) ? state.choices : DEFAULT_PROTECTION_CHOICES;

/** The picked length if the Circle offers it, else its first. */
export const pickOffered = <T>(offered: T[], picked: T): T => (offered.includes(picked) ? picked : offered[0]);

/** "1 day", "14 days". */
export const coolOffLabel = (days: number): string => (days === 1 ? t("club.oneDay") : t("club.days", { n: days }));

/** "6 months", "5 years". */
export const excludeLabel = (months: number): string => (months === 60 ? t("club.fiveYears") : t("club.months", { n: months }));

export interface ProtectionApi {
    getProtectionChallenge: (address: string, club: string, request: ProtectionRequest) => Promise<{ nonce: string; text: string }>;
    protect: (body: { address: string; club: string; nonce: string; signature: string; pubkey: string } & ProtectionRequest) => Promise<ProtectionState>;
}

/** Signs exactly this request with the player's wallet and sends it. */
export async function protect(api: ProtectionApi, handle: string, mnemonic: string, address: string, request: ProtectionRequest): Promise<ProtectionState> {
    const ch = await api.getProtectionChallenge(address, handle, request);
    const signed = await signChallenge(mnemonic, ch.text);
    if (signed.address !== address) throw new Error(t("club.walletMismatch"));
    return api.protect({ address, club: handle, nonce: ch.nonce, signature: signed.signature, pubkey: signed.pubkey, ...request });
}

/** The player's protection in a sentence. */
export function protectionText(p: ProtectionState): string {
    const date = p.until?.slice(0, 10);
    if (p.status === "cool-off") return t("club.protectBreak", { date: date ?? "" });
    if (p.status === "self-excluded") return date ? t("club.protectExcludedUntil", { date }) : t("club.protectExcludedForever");
    return t("club.protectOk");
}

/** Whether chat should show for this player at a club's table (mutes, bans and suspensions turn it off). */
export type ChatApi = { canChat: (handle: string, address: string) => Promise<{ allowed: boolean; reason?: string }> };
export async function chatRefusal(api: ChatApi, handle: string, address: string): Promise<string | null> {
    try {
        const r = await api.canChat(handle, address);
        return r.allowed ? null : (r.reason ?? t("club.chatOff"));
    } catch {
        // If the club service can't be reached, chat isn't blocked by it.
        return null;
    }
}

/** Background push (block52-club#26): this browser shows the club's notifications even when the lobby is closed. */
export interface PushApi {
    getPushKey: () => Promise<{ publicKey: string }>;
    getPushChallenge: (address: string, club: string) => Promise<{ nonce: string; text: string }>;
    savePush: (body: { address: string; club: string; nonce: string; signature: string; pubkey: string; subscription: PushSubscriptionJSON }) => Promise<unknown>;
}

export const pushSupported = (): boolean => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** VAPID keys come as base64url; the browser wants bytes. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
    const b64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(b64);
    const bytes = new Uint8Array(new ArrayBuffer(raw.length));
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
}

/** Asks the browser, subscribes it, and tells the club service, signed by the wallet. */
export async function enablePush(api: PushApi, handle: string, mnemonic: string, address: string): Promise<"on" | "blocked"> {
    if ((await Notification.requestPermission()) !== "granted") return "blocked";
    const reg = await navigator.serviceWorker.register("/club-push-sw.js");
    await navigator.serviceWorker.ready;
    const { publicKey } = await api.getPushKey();
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
    const ch = await api.getPushChallenge(address, handle);
    const signed = await signChallenge(mnemonic, ch.text);
    if (signed.address !== address) throw new Error(t("club.walletMismatch"));
    await api.savePush({ address, club: handle, nonce: ch.nonce, signature: signed.signature, pubkey: signed.pubkey, subscription: sub.toJSON() });
    return "on";
}

/** A full Circle table's waitlist, as one player sees it (/public/waitlist/:club/:gameId, block52-club games.waitlist). */
export interface WaitlistState {
    /** The Circle runs a waitlist (Settings → Games → Waitlist). */
    enabled: boolean;
    /** How many are waiting. */
    length: number;
    /** This player's place in line, 1 = next; null when not waiting. */
    position: number | null;
    /** A seat is free and is being held for this player. */
    seatOffered: boolean;
    /** How long a held seat waits before it goes to the next player. */
    offerMinutes: number;
}

export type WaitlistAction = "join" | "leave";

/** The calls changeWaitlist needs from the club API. */
export interface WaitlistApi {
    getWaitlistChallenge: (address: string, club: string, gameId: string, action: WaitlistAction) => Promise<{ nonce: string; text: string }>;
    setWaitlist: (body: { address: string; club: string; gameId: string; action: WaitlistAction; nonce: string; signature: string; pubkey: string }) => Promise<{ position: number | null; length: number }>;
}

/** Joins or leaves a table's waitlist, signed by the player's wallet so nobody can queue or drop someone else. */
export async function changeWaitlist(api: WaitlistApi, handle: string, mnemonic: string, address: string, gameId: string, action: WaitlistAction): Promise<{ position: number | null; length: number }> {
    const ch = await api.getWaitlistChallenge(address, handle, gameId, action);
    const signed = await signChallenge(mnemonic, ch.text);
    if (signed.address !== address) throw new Error(t("club.walletMismatch"));
    return api.setWaitlist({ address, club: handle, gameId, action, nonce: ch.nonce, signature: signed.signature, pubkey: signed.pubkey });
}

/** The line under the waitlist button: where the player is, or how many are waiting. */
export const waitlistText = (w: WaitlistState): string => {
    if (w.seatOffered) return t("lobby.waitlistSeatReady", { minutes: w.offerMinutes });
    if (hasValue(w.position)) return w.position === 1 ? t("lobby.waitlistNext") : t("lobby.waitlistPosition", { position: w.position, count: w.length });
    return w.length === 0 ? t("lobby.waitlistEmpty") : t("lobby.waitlistWaiting", { count: w.length }); // guards-ok
};
