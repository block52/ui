import { NonPlayerActionType } from "@block52/poker-vm-sdk";
import type { NetworkEndpoints } from "../../context/NetworkContext";
import type { PlayerActionResult } from "@block52/poker-ui-core/types";
import { executeTransportAction } from "./transportAction";

/**
 * Come back from away (ui#1078): submit the engine's `im-back` action.
 *
 * In a Sit & Go or tournament the engine marks a player away once the clock is
 * called on them. They stay in the game and keep paying blinds, and the engine
 * checks or folds for them the moment it is their turn. `im-back` clears that.
 * The engine offers it only to a player who is away and refuses it otherwise.
 *
 * @param tableId - The ID of the table (game ID on Cosmos)
 * @param network - The current network configuration from NetworkContext
 * @returns Promise with PlayerActionResult containing transaction details
 * @throws Error if Cosmos wallet is not initialized or if the action fails
 */
export async function imBack(tableId: string, network: NetworkEndpoints): Promise<PlayerActionResult> {
    return executeTransportAction(tableId, NonPlayerActionType.IM_BACK, 0n, network);
}
