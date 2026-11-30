import { describe, expect, it } from 'vitest';
import {
  assertHonestItineraryFare,
  createUnpricedItineraryFare,
  type FareExplanationNode,
} from '../src/fare.ts';
import { makeLocalizedNames } from '../src/locale.ts';
import { quoteDraft } from './fixtures.ts';
import { fareComponent, itineraryFare, testItineraryId } from './route-fixtures.ts';

describe('assertHonestItineraryFare', () => {
  const unpricedComponent = fareComponent(
    quoteDraft({ status: 'MISSING_DATA', totalAmountYen: null, breakdown: [] }),
  );

  it('accepts the sum of priced components', () => {
    const fare = itineraryFare();
    fare.components.push({ ...fareComponent(), id: 'base:second-fixture' });
    fare.totalAmountYen = 600;
    expect(() => assertHonestItineraryFare(fare)).not.toThrow();
  });

  it('rejects a total for a non-OK fare', () => {
    expect(() =>
      assertHonestItineraryFare({
        ...itineraryFare(),
        status: 'MISSING_DATA',
        components: [unpricedComponent],
      }),
    ).toThrow(/non-OK itinerary fare must have null totalAmountYen/);
  });

  it('rejects a total different from the sum of components', () => {
    expect(() => assertHonestItineraryFare({ ...itineraryFare(), totalAmountYen: 301 })).toThrow(
      /sum/,
    );
  });

  it('rejects an OK fare that has an unpriced component or no components', () => {
    for (const components of [[fareComponent(), unpricedComponent], []]) {
      expect(() => assertHonestItineraryFare({ ...itineraryFare(), components })).toThrow(
        /fully priced/,
      );
    }
  });

  it('rejects an amount on a non-OK descendant in the tree', () => {
    const node: FareExplanationNode = {
      id: 'fixture',
      label: makeLocalizedNames(),
      status: 'UNSUPPORTED',
      amountYen: 10,
      rule: null,
      children: [],
    };
    const tree: FareExplanationNode[] = [
      { ...node, id: 'parent', status: 'OK', amountYen: null, children: [node] },
    ];
    expect(() => assertHonestItineraryFare({ ...itineraryFare(), tree })).toThrow(
      /only OK fare explanation nodes/,
    );
  });

  it('validates component quotes before using their totals', () => {
    const component = fareComponent();
    if (component.quote.status === 'OK') {
      component.quote.totalAmountYen += 1;
    }
    expect(() =>
      assertHonestItineraryFare({ ...itineraryFare(), components: [component] }),
    ).toThrow(/breakdown sums/);
  });

  it('preserves the first refusal and keeps the total null even with priced components', () => {
    const base = {
      itineraryId: testItineraryId,
      ticketType: 'ic_card' as const,
      travelDate: '2028-02-29',
    };
    const later = fareComponent(
      quoteDraft({ status: 'UNSUPPORTED', totalAmountYen: null, breakdown: [] }),
    );
    const mixed = { ...base, components: [fareComponent(), unpricedComponent, later] };
    expect(createUnpricedItineraryFare(mixed, 'MISSING_DATA', 'fixture').totalAmountYen).toBeNull();
    expect(() => createUnpricedItineraryFare(mixed, 'UNSUPPORTED', 'fixture')).toThrow(
      /first non-OK/,
    );
    expect(createUnpricedItineraryFare(base, 'ERROR', 'fixture').components).toEqual([]);
  });
});
