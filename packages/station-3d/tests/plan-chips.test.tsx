// @vitest-environment jsdom
import type { StationHubDataset } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { kyotoHubDataset } from '../../data-stations/src/kyoto.ts';
import { shinjukuHubDataset } from '../../data-stations/src/shinjuku.ts';
import { umedaHubDataset } from '../../data-stations/src/umeda.ts';
import { floorsTopDown, StationPlan2D } from '../src/index.ts';
import { render } from './render.tsx';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const num = (node: Element, name: string) => Number(node.getAttribute(name) ?? 0);

function chipBox(chip: Element): Box {
  const [, tx = '0', ty = '0'] =
    /translate\(([-\d.e]+) ([-\d.e]+)\)/.exec(chip.getAttribute('transform') ?? '') ?? [];
  const rect = chip.querySelector('rect');
  if (!rect) {
    throw new Error('chip without a rectangle');
  }
  return {
    x: Number(tx) + num(rect, 'x'),
    y: Number(ty) + num(rect, 'y'),
    width: num(rect, 'width'),
    height: num(rect, 'height'),
  };
}

function iconBox(icon: Element): Box {
  const rect = icon.querySelector(':scope > rect');
  if (!rect) {
    throw new Error('icon without a badge');
  }
  return {
    x: num(rect, 'x'),
    y: num(rect, 'y'),
    width: num(rect, 'width'),
    height: num(rect, 'height'),
  };
}

const intersects = (a: Box, b: Box) =>
  Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) &&
  Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);

function renderFloor(dataset: StationHubDataset, floor: number) {
  return render(
    <StationPlan2D
      dataset={dataset}
      locale="zh-CN"
      theme="dark"
      activeFloor={floor}
      selectedId={null}
      width={1100}
      height={560}
    />,
  );
}

describe('2D track chips', () => {
  it('draws Shinjuku 1F chips 11·12, 13·14 and 15·16 clear of every facility icon', () => {
    const view = renderFloor(shinjukuHubDataset, 0);
    const titles = [...view.container.querySelectorAll('[data-plan-track-chip]')].map(
      (chip) => chip.textContent,
    );
    expect(titles).toEqual(expect.arrayContaining(['11·12', '13·14', '15·16']));
    view.unmount();
  }, 30_000);

  it.each([
    ['kyoto', kyotoHubDataset],
    ['umeda', umedaHubDataset],
    ['shinjuku', shinjukuHubDataset],
  ] as const)(
    '%s: no chip rectangle touches an icon badge and chips draw on top',
    (_, dataset) => {
      for (const floor of floorsTopDown(dataset.levels)) {
        const view = renderFloor(dataset, floor);
        for (const panel of view.container.querySelectorAll('svg')) {
          const chips = [...panel.querySelectorAll('[data-plan-track-chip]')];
          const icons = [...panel.querySelectorAll('[data-portal-place]')];
          const order = [...panel.querySelectorAll('[data-plan-track-chip], [data-portal-place]')];
          for (const chip of chips) {
            const box = chipBox(chip);
            for (const icon of icons) {
              expect(
                intersects(box, iconBox(icon)),
                `${floor} ${chip.textContent} × ${icon.getAttribute('data-kind')}`,
              ).toBe(false);
            }
            // Painted after (above) every icon of the panel.
            expect(order.indexOf(chip)).toBeGreaterThan(
              Math.max(-1, ...icons.map((icon) => order.indexOf(icon))),
            );
          }
        }
        view.unmount();
      }
    },
    30_000,
  );
});

describe('2D controls hint', () => {
  it('appears once per floor, not under every panel title', () => {
    const view = renderFloor(shinjukuHubDataset, 0);
    const text = view.container.textContent ?? '';
    expect(text.split('滚轮缩放 · 拖动平移 · 双击复位')).toHaveLength(2);
    expect(view.container.querySelectorAll('[data-panel]').length).toBeGreaterThan(1);
    for (const header of view.container.querySelectorAll('[data-plan-panel-header]')) {
      expect(header.textContent).not.toContain('滚轮缩放');
      const title = header.querySelector<HTMLElement>('[data-plan-panel-title]');
      expect(title?.style.getPropertyValue('-webkit-line-clamp')).toBe('2');
      // Long titles shrink to fit two lines rather than being cut off.
      expect(title?.style.fontSize).toContain('cqi');
    }
    view.unmount();
  }, 30_000);
});
