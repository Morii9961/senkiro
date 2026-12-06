// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { kyotoHubDataset, umedaHubDataset } from '../../data-stations/src/index.ts';
import { routePrefill, StationExplorer } from '../src/index.ts';
import { render } from './render.tsx';

afterEach(() => vi.restoreAllMocks());

const KYOTO_JR = 'sk:place:kyoto:jr-west-platform-4-5';
const KYOTO_SUBWAY = 'sk:place:kyoto:subway-platform';
const UMEDA_JR = 'sk:place:umeda:jr-7-8';
const UMEDA_HANKYU = 'sk:place:umeda:hk-1';

const explorer = (root: HTMLElement) => root.querySelector('[data-station-explorer]');
const result = (root: HTMLElement) => root.querySelector('[data-station-route-mode]');
const selects = (root: HTMLElement) => [...root.querySelectorAll('select')].slice(0, 2);

describe('routePrefill', () => {
  it('accepts two routable places of the dataset and nothing else', () => {
    expect(routePrefill(kyotoHubDataset, KYOTO_JR, KYOTO_SUBWAY)?.key).toBe(
      `${KYOTO_JR}>${KYOTO_SUBWAY}`,
    );
    expect(routePrefill(kyotoHubDataset, UMEDA_JR, KYOTO_SUBWAY)).toBeNull();
    expect(routePrefill(kyotoHubDataset, KYOTO_JR, 'sk:place:kyoto:nope')).toBeNull();
    expect(routePrefill(kyotoHubDataset, KYOTO_JR, KYOTO_JR)).toBeNull();
    expect(routePrefill(kyotoHubDataset, KYOTO_JR, null)).toBeNull();
    expect(routePrefill(kyotoHubDataset, undefined, undefined)).toBeNull();
  });
});

describe('StationExplorer route prefill (routeFromId / routeToId)', () => {
  it('opens Kyoto with the prefilled route and its steps', () => {
    const { container, unmount } = render(
      <StationExplorer
        dataset={kyotoHubDataset}
        locale="ja"
        routeFromId={KYOTO_JR}
        routeToId={KYOTO_SUBWAY}
      />,
    );
    expect(explorer(container)?.getAttribute('data-route-prefill')).toBe('applied');
    expect(selects(container).map((select) => select.value)).toEqual([KYOTO_JR, KYOTO_SUBWAY]);
    expect(result(container)?.getAttribute('data-reachable')).toBe('true');
    expect(result(container)?.getAttribute('data-station-route-mode')).toBe('standard');
    expect(result(container)?.querySelectorAll('li').length).toBeGreaterThan(0);
    unmount();
  });

  it('routes step-free when `stepFree` is set, as a step-free itinerary opens it', () => {
    const { container, unmount } = render(
      <StationExplorer
        dataset={umedaHubDataset}
        locale="en"
        routeFromId={UMEDA_JR}
        routeToId={UMEDA_HANKYU}
        stepFree
      />,
    );
    expect(explorer(container)?.getAttribute('data-route-prefill')).toBe('applied');
    expect(result(container)?.getAttribute('data-station-route-mode')).toBe('step_free');
    expect(result(container)?.getAttribute('data-reachable')).toBe('true');
    unmount();
  });

  it('ignores IDs from another dataset or unknown IDs, and says so', () => {
    const { container, unmount } = render(
      <StationExplorer
        dataset={kyotoHubDataset}
        locale="zh-CN"
        routeFromId={UMEDA_JR}
        routeToId="sk:place:kyoto:does-not-exist"
      />,
    );
    expect(explorer(container)?.getAttribute('data-route-prefill')).toBe('ignored');
    expect(container.querySelector('[data-route-prefill-note]')?.textContent).toContain(
      '不属于本站模型',
    );
    expect(selects(container).map((select) => select.value)).toEqual(['', '']);
    // No route was computed at all.
    expect(result(container)).toBeNull();
    unmount();
  });

  it('leaves the explorer unchanged without the props', () => {
    const { container, unmount } = render(
      <StationExplorer dataset={kyotoHubDataset} locale="en" />,
    );
    expect(explorer(container)?.getAttribute('data-route-prefill')).toBe('');
    expect(container.querySelector('[data-route-prefill-note]')).toBeNull();
    unmount();
  });

  it('keeps the user’s edit for the same pair and applies a new pair', () => {
    const view = (from: string, to: string) => (
      <StationExplorer dataset={kyotoHubDataset} locale="en" routeFromId={from} routeToId={to} />
    );
    const { container, rerender, unmount } = render(view(KYOTO_JR, KYOTO_SUBWAY));
    const [fromSelect] = selects(container);
    if (fromSelect === undefined) {
      throw new Error('no from select');
    }
    fromSelect.value = 'sk:place:kyoto:jr-west-platform-6-7';
    act(() => fromSelect.dispatchEvent(new Event('change', { bubbles: true })));
    expect(explorer(container)?.getAttribute('data-route-prefill')).toBe('edited');
    rerender(view(KYOTO_JR, KYOTO_SUBWAY));
    expect(selects(container)[0]?.value).toBe('sk:place:kyoto:jr-west-platform-6-7');
    rerender(view('sk:place:kyoto:shinkansen-platform-13-14', KYOTO_SUBWAY));
    expect(selects(container).map((select) => select.value)).toEqual([
      'sk:place:kyoto:shinkansen-platform-13-14',
      KYOTO_SUBWAY,
    ]);
    expect(explorer(container)?.getAttribute('data-route-prefill')).toBe('applied');
    unmount();
  });
});

describe('StationExplorer fullscreen route drafts', () => {
  it('isolates a controlled mode and publishes changes from the sidebar', () => {
    const onStepFreeChange = vi.fn();
    const onLevelChange = vi.fn();
    const onSelect = vi.fn();
    const { container, unmount } = render(
      <StationExplorer
        dataset={umedaHubDataset}
        locale="en"
        routeFromId={UMEDA_JR}
        routeToId={UMEDA_HANKYU}
        stepFree={false}
        onStepFreeChange={onStepFreeChange}
        onLevelChange={onLevelChange}
        onSelect={onSelect}
      />,
    );
    const dialog = container.querySelector('dialog');
    const enter = container.querySelector<HTMLButtonElement>('[data-station-enter-fullscreen]');
    const mode = container.querySelector<HTMLInputElement>('input[type=checkbox]');
    if (!dialog || !enter || !mode) {
      throw new Error('missing route controls');
    }
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
    };
    act(() => enter.click());
    act(() => mode.click());
    expect(result(container)?.getAttribute('data-station-route-mode')).toBe('step_free');
    const [from] = selects(container);
    if (!from) {
      throw new Error('missing departure select');
    }
    from.value = '';
    act(() => from.dispatchEvent(new Event('change', { bubbles: true })));
    expect(explorer(container)?.getAttribute('data-route-prefill')).toBe('edited');
    expect(onStepFreeChange).not.toHaveBeenCalled();
    expect(onLevelChange).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
    act(() =>
      container.querySelector<HTMLButtonElement>('[data-station-exit-fullscreen]')?.click(),
    );
    expect(selects(container).map((select) => select.value)).toEqual([UMEDA_JR, UMEDA_HANKYU]);
    expect(result(container)?.getAttribute('data-station-route-mode')).toBe('standard');
    expect(explorer(container)?.getAttribute('data-route-prefill')).toBe('applied');
    expect(document.activeElement).toBe(enter);
    act(() => mode.click());
    expect(onStepFreeChange.mock.calls).toEqual([[true]]);
    unmount();
  });
});
