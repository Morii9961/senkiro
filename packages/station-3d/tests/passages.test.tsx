// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { umedaHubDataset } from '../../data-stations/src/umeda.ts';
import { StationPlan2D } from '../src/index.ts';
import { PASSAGE_WIDTH, passageSpans } from '../src/planGeometry.ts';
import { buildStationInstances } from '../src/scene/geometry.ts';
import { Finish } from '../src/scene/materials.ts';
import { fixtureHub, link, lk, pl, place } from './fixtures.ts';
import { render } from './render.tsx';

const r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 });

/** Fixture plus, on floor −1: a far hall (other level record), and two kiosks inside it. */
function hub() {
  const data = fixtureHub();
  data.places.push(
    place('far', 'a-b1', 'concourse', 'unpaid', r(0, 30, 10, 36)),
    place('kiosk-1', 'b-b1', 'concourse', 'unpaid', r(2, 31, 3, 32)),
    place('kiosk-2', 'b-b1', 'concourse', 'unpaid', r(6, 31, 7, 32)),
    place('touching', 'b-b1', 'concourse', 'unpaid', r(-6, 10, 0, 16)),
  );
  data.links.push(
    link('free-far', 'passage', 'b-free', 'far'),
    link('kiosks', 'passage', 'kiosk-1', 'kiosk-2'),
    link('touching', 'passage', 'touching', 'b-free'),
  );
  return data;
}

function spansOf(data: ReturnType<typeof hub>) {
  const ordinals = new Map(data.levels.map(({ id, ordinal }) => [id, ordinal]));
  return passageSpans(data.links, new Map(data.places.map((p) => [p.id, p])), (id) =>
    ordinals.get(id),
  );
}

describe('same-floor passage walkways', () => {
  it('spans a gap between places of one floor, edge to edge, and nothing else', () => {
    const spans = spansOf(hub());
    expect(spans.map(({ link }) => link.id)).toEqual([lk('free-far')]);
    const [span] = spans;
    // From b-free's far edge (z = 16) to the far hall's near edge (z = 30).
    expect(span?.start.z).toBe(16);
    expect(span?.end.z).toBe(30);
    // Street entrances, touching places and places inside one hall get no walkway.
    expect(spans.some(({ link }) => link.id === lk('entrance-hall'))).toBe(false);
  });

  it('builds the walkway as a tiled deck with kerbs underground, not a floating line', () => {
    const { instances, anchors } = buildStationInstances(hub(), null, true);
    const parts = instances.filter(({ owner }) => owner === lk('free-far'));
    const deck = parts.filter(({ role }) => role === 'deck');
    expect(deck).toHaveLength(1);
    expect(deck[0]?.finish).toBe(Finish.tile);
    expect(deck[0]?.tone).toBe('unpaid');
    // Two kerbs: both ends are underground concourses.
    expect(parts.filter(({ tone }) => tone === 'wall')).toHaveLength(2);
    expect(anchors.has(lk('free-far'))).toBe(true);
    for (const id of [lk('kiosks'), lk('touching')]) {
      expect(instances.some(({ owner }) => owner === id)).toBe(false);
    }
    // The deck is as wide as Lab B's walkway.
    const matrix = deck[0]?.matrix.elements ?? [];
    expect(Math.hypot(matrix[0] ?? 0, matrix[1] ?? 0, matrix[2] ?? 0)).toBeCloseTo(PASSAGE_WIDTH);
  });

  it('draws Umeda B1F walkways as filled bands and lists them in the legend', () => {
    const view = render(
      <StationPlan2D
        dataset={umedaHubDataset}
        locale="zh-CN"
        theme="light"
        activeFloor={-1}
        selectedId={null}
      />,
    );
    const bands = [...view.container.querySelectorAll('[data-plan-connection]')];
    const ids = bands.map((band) => band.getAttribute('data-plan-connection'));
    expect(ids).toContain('sk:link:umeda:whity-main-via-metro-south-out');
    for (const band of bands) {
      const fill = band.querySelector('[data-plan-passage-band]');
      expect(Number(fill?.getAttribute('stroke-width'))).toBeGreaterThan(2);
      expect(band.querySelector('[stroke-dasharray]')).toBeNull();
      expect(
        umedaHubDataset.links.find(({ id }) => id === band.getAttribute('data-plan-connection'))
          ?.kind,
      ).toBe('passage');
    }
    expect(view.container.textContent).toContain('通道（走向示意）');
    view.unmount();
  });

  it('builds Umeda B1F walkways in 3D', () => {
    const { instances } = buildStationInstances(umedaHubDataset, -1, false);
    expect(
      instances.some(
        ({ owner, role }) =>
          owner === 'sk:link:umeda:whity-main-via-metro-south-out' && role === 'deck',
      ),
    ).toBe(true);
    expect(pl('far')).toBe('sk:place:test:far');
    // M8: a floor view draws only that floor — every walkway joins two B1F places.
    const ordinal = new Map(umedaHubDataset.levels.map(({ id, ordinal: o }) => [id, o]));
    const places = new Map(umedaHubDataset.places.map((p) => [p.id, p]));
    for (const { owner } of instances) {
      const place = places.get(owner as never);
      const link = umedaHubDataset.links.find(({ id }) => id === owner);
      const floors = place
        ? [ordinal.get(place.levelId)]
        : [link?.fromPlaceId, link?.toPlaceId].map((id) => {
            const end = id && places.get(id);
            return end ? ordinal.get(end.levelId) : undefined;
          });
      expect(floors, String(owner)).toContain(-1);
    }
  });
});
