import { describe, expect, it } from 'vitest';
import {
  isPrintedTicketKind,
  isPrintedTicketLayoutId,
  MUSEUM_FARE_PRODUCT_KINDS,
  PRINTED_TICKET_KINDS,
  PRINTED_TICKET_LAYOUT_IDS,
} from '../src/index.ts';

describe('P4-S12-B printed ticket contract', () => {
  it('adds kinds without touching the stored fare product kinds', () => {
    // local-db builds a SQL CHECK from this list, so growing it would reject old databases.
    expect(MUSEUM_FARE_PRODUCT_KINDS).toEqual([
      'jr-fare',
      'jr-ltd-exp-unreserved',
      'jr-ltd-exp-reserved',
      'private-fare',
    ]);
    expect(PRINTED_TICKET_KINDS.slice(0, 4)).toEqual(MUSEUM_FARE_PRODUCT_KINDS);
    expect(PRINTED_TICKET_KINDS.slice(4)).toEqual([
      'jr-reserved-seat',
      'private-ltd-exp',
      'private-fare',
      'private-free-pass',
      'jr-free-pass',
    ]);
  });

  it('recognises only its own kinds and layouts', () => {
    expect(PRINTED_TICKET_KINDS.every(isPrintedTicketKind)).toBe(true);
    expect(PRINTED_TICKET_LAYOUT_IDS.every(isPrintedTicketLayoutId)).toBe(true);
    for (const bad of ['pass', '', null, 3, 'JR-FARE']) {
      expect(isPrintedTicketKind(bad)).toBe(false);
      expect(isPrintedTicketLayoutId(bad)).toBe(false);
    }
  });
});
