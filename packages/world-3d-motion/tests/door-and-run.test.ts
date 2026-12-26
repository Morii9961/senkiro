import { describe, expect, it } from 'vitest';
import {
  buildSmoothTrack,
  type CabTelemetry,
  DOOR_LEAF_NAMES,
  type DoorLeafRest,
  DoorRigError,
  doorLeafRestsFromNodes,
  RunPlanError,
  TrainDoorDriver,
  TrainRunController,
} from '../src/index.ts';

/** Synthetic closed-leaf X positions for a 4-door car (test fixture, not a measured model). */
function fixtureClosedX(offset = 0): Record<string, number> {
  const out: Record<string, number> = {};
  [-7.2, -2.4, 2.4, 7.2].forEach((cx, i) => {
    for (const side of ['L', 'R']) {
      out[`door_${side}${i + 1}_a`] = cx + offset - 0.325;
      out[`door_${side}${i + 1}_b`] = cx + offset + 0.325;
    }
  });
  return out;
}

function driver(
  platformDoors: ConstructorParameters<typeof TrainDoorDriver>[0]['platformDoors'] = [],
) {
  const rests = doorLeafRestsFromNodes(fixtureClosedX());
  return new TrainDoorDriver({
    cars: Array.from({ length: 11 }, (_, i) =>
      i === 9 ? doorLeafRestsFromNodes(fixtureClosedX(-0.69)) : rests,
    ),
    platformDoors,
  });
}

describe('door leaf driver', () => {
  it('names all 16 V3 leaves door_{L|R}{1..4}_{a|b}', () => {
    expect(DOOR_LEAF_NAMES).toHaveLength(16);
    expect(new Set(DOOR_LEAF_NAMES).size).toBe(16);
    expect(DOOR_LEAF_NAMES[0]).toBe('door_L1_a');
    expect(DOOR_LEAF_NAMES[15]).toBe('door_R4_b');
  });

  it('opens the lower-X leaf towards −X and its partner towards +X', () => {
    const rests = doorLeafRestsFromNodes(fixtureClosedX());
    const a = rests.find((r) => r.name === 'door_L2_a') as DoorLeafRest;
    const b = rests.find((r) => r.name === 'door_L2_b') as DoorLeafRest;
    expect(a.strokeX).toBe(-0.65);
    expect(b.strokeX).toBe(0.65);
    expect(() => doorLeafRestsFromNodes({ door_L1_a: 0 })).toThrow(DoorRigError);
  });

  it('evaluates x0 + strokeX·t·t·(3−2t) in closed form with no accumulated error', () => {
    const d = driver();
    d.command('L', 'open', 10);
    const half = 10 + d.openDurationS / 2;
    const rest = doorLeafRestsFromNodes(fixtureClosedX()).find(
      (r) => r.name === 'door_L1_a',
    ) as DoorLeafRest;
    expect(d.leafX(0, 'door_L1_a', half)).toBeCloseTo(rest.x0 + rest.strokeX * 0.5, 12);
    // Querying many tiny frames first changes nothing about later values.
    for (let t = 10; t < 11; t += 1e-4) {
      d.sampleCar(0, t);
    }
    const t = 10 + 0.37;
    const p = 0.37 / d.openDurationS;
    expect(d.leafX(0, 'door_L1_a', t)).toBeCloseTo(
      rest.x0 + rest.strokeX * (p * p * (3 - 2 * p)),
      12,
    );
    expect(d.leafX(0, 'door_L1_a', 99)).toBe(rest.x0 + rest.strokeX);
    expect(d.state('L', 99)).toBe('open');
    expect(d.state('R', 99)).toBe('closed');
    // Car 10 (index 9) keeps its own offset rest positions.
    expect(d.leafX(9, 'door_L1_a', 99)).toBeCloseTo(rest.x0 - 0.69 + rest.strokeX, 12);
  });

  it('reverses mid-stroke continuously from the exact current progress', () => {
    const d = driver();
    d.command('R', 'open', 0);
    const before = d.leafX(0, 'door_R3_b', 1);
    d.command('R', 'close', 1);
    expect(d.leafX(0, 'door_R3_b', 1)).toBe(before);
    expect(d.state('R', 1.01)).toBe('closing');
    const p = 1 / d.openDurationS;
    expect(d.state('R', 1 + p * d.closeDurationS + 1e-9)).toBe('closed');
  });

  it('keeps doorSyncAllowed false without measured platform-door data', () => {
    const d = driver();
    expect(d.doorSyncAllowed('station-a')).toBe(false);
    expect(d.autoOpenAtStop('station-a', 0)).toBe(false);
    expect(d.state('L', 5)).toBe('closed');
    const measured = driver([{ stationId: 'station-a', side: 'R', sourceId: 'survey:fixture' }]);
    expect(measured.doorSyncAllowed('station-a')).toBe(true);
    expect(measured.autoOpenAtStop('station-a', 0)).toBe(true);
    expect(measured.state('R', 10)).toBe('open');
    expect(() => driver([{ stationId: 'x', side: 'L', sourceId: ' ' }])).toThrow(DoorRigError);
  });

  it('drives cars with three doors a side', () => {
    const closed: Record<string, number> = {};
    for (const side of ['L', 'R']) {
      for (const [i, x] of [5.68, 0, -5.68].entries()) {
        closed[`door_${side}${i + 1}_a`] = x + 0.32;
        closed[`door_${side}${i + 1}_b`] = x - 0.32;
      }
    }
    const rests = doorLeafRestsFromNodes(closed, 0.65, 3);
    expect(rests).toHaveLength(12);
    const doors = new TrainDoorDriver({ cars: [rests] });
    doors.command('L', 'open', 0);
    expect(doors.leafX(0, 'door_L3_a', 99)).toBeCloseTo(-5.36 + 0.65, 9);
    expect(doors.leafX(0, 'door_R3_a', 99)).toBeCloseTo(-5.36, 9);
    expect(() => new TrainDoorDriver({ cars: [rests.slice(1)] })).toThrow(DoorRigError);
  });

  it('rejects a car rig with a missing leaf', () => {
    const partial = doorLeafRestsFromNodes(fixtureClosedX()).slice(0, 15);
    expect(() => new TrainDoorDriver({ cars: [partial] })).toThrow(DoorRigError);
  });
});

describe('run controller and cab telemetry', () => {
  const track = buildSmoothTrack([
    { east: 0, north: 0, up: 0 },
    { east: 2000, north: 0, up: 0 },
  ]);
  const stops = [
    { stationId: 'station-a', stopChainageM: 200, dwellS: 20 },
    { stationId: 'station-b', stopChainageM: 1100, dwellS: 20 },
    { stationId: 'station-c', stopChainageM: 1900, dwellS: 20 },
  ];

  function run(doors: TrainDoorDriver | null, mass: number | null = null) {
    const rc = new TrainRunController({
      track,
      stops,
      startChainageM: 200,
      doors,
      profile: { consistMassKg: mass },
    });
    const log: CabTelemetry[] = [];
    for (let i = 0; i < 60 * 400 && rc.currentPhase !== 'terminated'; i += 1) {
      rc.step(1 / 60);
      log.push(rc.telemetry());
    }
    return { rc, log };
  }

  it('stops exactly on every mark, exactly at rest, within the speed limit', () => {
    const { rc, log } = run(null);
    expect(rc.currentPhase).toBe('terminated');
    const dwellStarts = log.filter((t, i) => t.phase === 'dwell' && log[i - 1]?.phase !== 'dwell');
    expect(dwellStarts.map((t) => t.chainageM)).toEqual([200, 1100, 1900]);
    for (const t of log) {
      if (t.phase === 'dwell') {
        expect(t.speedMps).toBe(0);
        expect(t.brakeNotch).toBeGreaterThan(0);
      }
      expect(t.speedKmh).toBeLessThanOrEqual(90 + 1e-9);
      expect(t.speedKmh).toBeCloseTo(t.speedMps * 3.6, 12);
      if (t.phase === 'braking') {
        expect(t.brakeNotch).toBeGreaterThanOrEqual(1);
        expect(t.brakeNotch).toBeLessThanOrEqual(7);
        expect(t.powerNotch).toBe(0);
      }
      if (t.phase === 'accelerating' && t.accelMps2 > 0) {
        expect(t.powerNotch).toBeGreaterThanOrEqual(1);
        expect(t.powerNotch).toBeLessThanOrEqual(4);
      }
      expect(t.brakeForceKn).toBeNull();
    }
    expect(Math.max(...log.map((t) => t.speedKmh))).toBeGreaterThan(60);
  });

  it('streams next-stop distance and reports unsynced doors honestly', () => {
    const { log } = run(driver());
    const moving = log.find((t) => t.phase === 'cruising' || t.phase === 'accelerating');
    expect(moving?.nextStationId).toBe('station-b');
    expect(moving?.distanceToNextStopM).toBeCloseTo(1100 - (moving?.chainageM ?? 0), 9);
    for (const t of log) {
      expect(t.doorSyncAllowed).toBe(false);
      expect(t.doorsLeft).toBe('closed');
      expect(t.doorsRight).toBe('closed');
    }
  });

  it('opens and closes measured platform doors inside the dwell, then departs', () => {
    const d = driver([{ stationId: 'station-b', side: 'L', sourceId: 'survey:fixture' }]);
    const { log } = run(d, 300_000);
    const atB = log.filter((t) => t.currentStationId === 'station-b');
    expect(atB.some((t) => t.doorsLeft === 'open')).toBe(true);
    expect(atB.every((t) => t.doorSyncAllowed)).toBe(true);
    const departIdx = log.findIndex(
      (t, i) =>
        i > 0 && log[i - 1]?.currentStationId === 'station-b' && t.currentStationId === null,
    );
    expect(departIdx).toBeGreaterThan(0);
    expect(log[departIdx]?.doorsLeft).toBe('closed');
    const braking = log.find((t) => t.phase === 'braking' && t.brakeDecelMps2 > 0);
    expect(braking?.brakeForceKn).toBeCloseTo((300_000 * (braking?.brakeDecelMps2 ?? 0)) / 1000, 9);
  });

  it('reports a full lap to the only stop of a loop while dwelling there', () => {
    const loop = buildSmoothTrack(
      Array.from({ length: 200 }, (_, i) => ({
        east: 300 * Math.cos((2 * Math.PI * i) / 200),
        north: 300 * Math.sin((2 * Math.PI * i) / 200),
        up: 0,
      })),
      { closed: true },
    );
    const rc = new TrainRunController({
      track: loop,
      stops: [{ stationId: 'only', stopChainageM: 50, dwellS: 5 }],
      startChainageM: 50,
    });
    rc.step(1);
    expect(rc.telemetry().distanceToNextStopM).toBeCloseTo(loop.lengthM, 9);
    expect(() => new TrainRunController({ track: loop, stops: [], startChainageM: 0 })).toThrow(
      RunPlanError,
    );
  });
});
