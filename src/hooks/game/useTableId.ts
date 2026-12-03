/**
 * The game id of the table this component belongs to: the multi-table workspace's
 * table when there is one (ui#834), otherwise the route's (`/table/:id`, or
 * `/tournament/:tournamentId/table/:n` for a multi-table tournament's table).
 */
export { useTableId } from "../../context/TableIdContext";
