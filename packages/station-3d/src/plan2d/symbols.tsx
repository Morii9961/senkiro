export const ACCESS_KINDS = [
  'stairs',
  'steps',
  'escalator',
  'elevator',
  'ramp',
  'moving_walkway',
] as const;
export type AccessKind = (typeof ACCESS_KINDS)[number] | 'entrance' | 'landing';

export function AccessSymbol({ kind }: { kind: AccessKind }) {
  const outline = {
    stairs: 'M1 10h3V7h3V4h3V1',
    // A few steps within one floor: a single riser, unlike the flight of `stairs`.
    steps: 'M1 9h5V4h5',
    escalator: 'M1 10h2l6-8h2M1 8h1l6-8h3',
    elevator: 'M1 1h10v10H1z',
    ramp: 'M1 10h10V4z',
    moving_walkway: 'M1 9.5 11 6M2 6.5l4.5-3M4 3.2l3 .1-1 2.7',
    entrance: 'M2 10V2h8v8M4 7h4M6 5l2 2-2 2',
    landing: 'M6 3v6M3 6h6',
  }[kind];
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d={outline} fill="none" stroke="currentColor" strokeWidth={1.2} />
      {kind === 'elevator' ? <path d="m6 2.5-2 2.6h4zm0 7-2-2.6h4z" fill="currentColor" /> : null}
    </g>
  );
}
