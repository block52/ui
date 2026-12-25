/**
 * Hand replay over the indexer's GraphQL endpoint (ui#1025 step 3).
 *
 * One request replaces the two REST calls the replay page made (the game's hands
 * list, then the selected hand): `poker_hands` for the list, and the one hand by
 * number with its `cards` (revealed cards) and `result` relations. The old REST
 * `HandDetail.deck` is dropped — the server never returned it (the "Full Deck"
 * section never rendered), so nothing is lost.
 */
import type { HandDetail, HandListItem, HandResult, RevealedCard } from "../pages/explorer/types";

/** A hands-list row as the query selects it (the fields the list needs). */
export interface HandListRow {
    game_id: string;
    hand_number: number;
    block_height: number;
    deck_seed: string;
    tx_hash: string;
    indexed_at: string;
}

/** The selected hand with its revealed cards and result through the relations. */
export interface HandDetailRow extends HandListRow {
    cards: { card: string; card_type: "community" | "hole"; position: number }[];
    result: { winner_count: number; community_cards: string[]; tx_hash: string; indexed_at: string } | null;
}

export interface HandReplayReply {
    hands: HandListRow[];
    hand: HandDetailRow[];
}

/**
 * The game's hands list plus the one hand selected by number, in a single request.
 * `handNumber` 0 (no hand selected) returns an empty `hand`, so the list still loads.
 */
export const HAND_REPLAY_QUERY = `query HandReplay($gameId: String!, $handNumber: Int!) {
    hands: poker_hands(where: {game_id: {_eq: $gameId}}, order_by: {hand_number: asc}, limit: 1000) {
        game_id
        hand_number
        block_height
        deck_seed
        tx_hash
        indexed_at
    }
    hand: poker_hands(where: {game_id: {_eq: $gameId}, hand_number: {_eq: $handNumber}}, limit: 1) {
        game_id
        hand_number
        block_height
        deck_seed
        tx_hash
        indexed_at
        cards { card card_type position }
        result { winner_count community_cards tx_hash indexed_at }
    }
}`;

/** The game's hands list for the navigation strip. */
export function toHandList(rows: HandListRow[]): HandListItem[] {
    return rows.map(row => ({
        game_id: row.game_id,
        hand_number: row.hand_number,
        block_height: row.block_height,
        deck_seed: row.deck_seed,
        // The server never returned a deck string; keep the field for the type, empty.
        deck: "",
        tx_hash: row.tx_hash,
        created_at: row.indexed_at
    }));
}

/** The selected hand for the detail view, or null when it isn't indexed. */
export function toHandDetail(rows: HandDetailRow[]): HandDetail | null {
    const row = rows[0];
    if (!row) return null;
    const revealed_cards: RevealedCard[] = row.cards.map((card, i) => ({
        id: i,
        game_id: row.game_id,
        hand_number: row.hand_number,
        block_height: row.block_height,
        card: card.card,
        card_type: card.card_type,
        position: card.position,
        created_at: row.indexed_at
    }));
    const result: HandResult | null = row.result
        ? {
              game_id: row.game_id,
              hand_number: row.hand_number,
              block_height: row.block_height,
              community_cards: row.result.community_cards,
              winner_count: row.result.winner_count,
              tx_hash: row.result.tx_hash,
              created_at: row.result.indexed_at
          }
        : null;
    return {
        game_id: row.game_id,
        hand_number: row.hand_number,
        block_height: row.block_height,
        deck_seed: row.deck_seed,
        deck: "",
        tx_hash: row.tx_hash,
        created_at: row.indexed_at,
        result,
        revealed_cards
    };
}
