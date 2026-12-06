import { Navigate } from '@tanstack/react-router';
import { parseWebSearch } from '../app/search.ts';

/**
 * `module=tickets` survives only in old links (P3.5-W2): fares moved to Route and the
 * Ticket Museum to Journey. The router rewrites such links before render; should a
 * component still navigate here, this forwards it the same way.
 */
export function TicketsModule() {
  return <Navigate to="/" search={(prev) => parseWebSearch({ ...prev })} replace />;
}
