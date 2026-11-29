// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { umedaHubDataset } from '../../data-stations/src/umeda.ts';
import {
  buildIndoorGraph,
  findStationRoute,
  MAX_TRANSFERS,
  platformTransfers,
  StationExplorer,
} from '../src/index.ts';
import { render } from './render.tsx';

const JR_1_2 = 'sk:place:umeda:jr-1-2';

describe('derived platform transfers', () => {
  it('lists other lines’ platforms with the route’s gate passes and level changes, fewest first', () => {
    const graph = buildIndoorGraph(umedaHubDataset);
    const transfers = platformTransfers(graph, umedaHubDataset, JR_1_2);
    expect(transfers.length).toBeGreaterThan(0);
    expect(transfers.length).toBeLessThanOrEqual(MAX_TRANSFERS);
    for (const [i, entry] of transfers.entries()) {
      const route = findStationRoute(graph, {
        complexId: umedaHubDataset.complex.id,
        fromPlaceId: JR_1_2,
        toPlaceId: entry.platform.id,
        mode: 'standard',
      });
      expect(route.reachable && route.gatePasses).toBe(entry.gatePasses);
      expect(route.reachable && route.levelChanges).toBe(entry.levelChanges);
      expect(entry.platform.kind).toBe('platform');
      const prior = transfers[i - 1];
      if (prior) {
        expect(
          prior.gatePasses < entry.gatePasses ||
            (prior.gatePasses === entry.gatePasses && prior.levelChanges <= entry.levelChanges),
        ).toBe(true);
      }
    }
    expect(platformTransfers(graph, umedaHubDataset, 'sk:place:umeda:missing')).toEqual([]);
  });

  it('shows them in the platform details, marked derived and schematic', () => {
    const view = render(
      <StationExplorer dataset={umedaHubDataset} locale="zh-CN" selectedId={JR_1_2} />,
    );
    const section = view.container.querySelector('[data-detail-transfers]');
    expect(section?.textContent).toContain('换乘');
    expect(section?.textContent).toContain('推导 · 示意');
    expect(section?.textContent).toMatch(/\d+ 次过闸 · \d+ 次换层/);
    expect(section?.querySelectorAll('[data-transfer-to]').length).toBeGreaterThan(0);
    view.unmount();
  });
});
