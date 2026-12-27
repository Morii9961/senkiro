// @vitest-environment jsdom
/** P4-S11: the route panel says why a route borrows a third company's paid area. */
import type { Locale, StationHubDataset } from '@senkiro/contracts';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  hakataHubDataset,
  ikebukuroHubDataset,
  shibuyaHubDataset,
  shinagawaHubDataset,
} from '../../data-stations/src/index.ts';
import { viaPaidAreaNotice } from '../src/i18n.ts';
import { StationExplorer } from '../src/ui/StationExplorer.tsx';
import { type Rendered, render } from './render.tsx';

let view: Rendered | undefined;

afterEach(() => {
  view?.unmount();
  view = undefined;
});

function show(
  dataset: StationHubDataset,
  from: string,
  to: string,
  locale: Locale = 'zh-CN',
  stepFree = false,
) {
  view = render(
    <StationExplorer
      dataset={dataset}
      locale={locale}
      stepFree={stepFree}
      routeFromId={from as never}
      routeToId={to as never}
    />,
  );
  const { container } = view;
  return {
    container,
    notices: () => [...container.querySelectorAll<HTMLElement>('[data-route-via-paid-area]')],
  };
}

describe('why a route borrows a paid area', () => {
  it.each([
    ['zh-CN', '东武铁道的站内图画出了这条路线，', '不代表现实中必须进站'],
    ['ja', '東武鉄道の構内図に描かれている経路です。', '必要があるとは限りません'],
    ['en', 'The company’s own station map draws this way.', 'does not mean you must enter'],
  ] as const)('names the plan that draws the way and lists it, in %s', (locale, drawn, model) => {
    const { container, notices } = show(
      ikebukuroHubDataset,
      'sk:place:ikebukuro:jr-east-platform-3-4',
      'sk:place:ikebukuro:west-exit-south',
      locale,
      true,
    );
    expect(notices().map((item) => item.dataset.routeViaPaidArea)).toEqual([
      'drawn_on_operator_plan',
    ]);
    expect(notices()[0]?.textContent).toContain(drawn);
    expect(notices()[0]?.textContent).not.toContain(model);
    expect(container.querySelector('dialog[open]')).toBeNull();
    act(() => notices()[0]?.querySelector('button')?.click());
    const dialog = container.querySelector('dialog[open]');
    const plan = ikebukuroHubDataset.sources.filter(({ id }) => id.endsWith(':tobu-map'));
    expect(dialog?.querySelectorAll('li')).toHaveLength(1);
    expect(dialog?.textContent).toContain(plan[0]?.title);
    act(() => dialog?.querySelector('button')?.click());
    expect(container.querySelector('dialog[open]')).toBeNull();
  });

  it('does not say a way must be taken where the model only lacks the streets', () => {
    const { notices } = show(
      shibuyaHubDataset,
      'sk:place:shibuya:jr-east-platform-1-2',
      'sk:place:shibuya:tokyo-metro-hikarie-lobby',
    );
    expect(notices().map((item) => item.dataset.routeViaPaidArea)).toEqual(['only_way_in_model']);
    expect(notices()[0]?.textContent).toContain('模型没有收录站外道路，不代表现实中必须进站');
    expect(notices()[0]?.textContent).not.toContain('站内图画出');
    expect(notices()[0]?.querySelector('button')).toBeNull();
  });

  it('says the way around is unconfirmed on the confirmed step-free way only', () => {
    const { container, notices } = show(
      hakataHubDataset,
      'sk:place:hakata:jr-kyushu-platform-1-2',
      'sk:place:hakata:subway-exit-e2',
      'zh-CN',
      true,
    );
    expect(notices()).toHaveLength(0);
    act(() =>
      container.querySelector<HTMLButtonElement>('[data-route-confirmed-way] button')?.click(),
    );
    expect(notices().map((item) => item.dataset.routeViaPaidArea)).toEqual(['only_confirmed_way']);
    expect(notices()[0]?.textContent).toContain('不借道的路线含有无台阶未核实的路段');
  });

  it('keeps the three reasons and the plain notice apart in every locale', () => {
    for (const locale of ['zh-CN', 'ja', 'en'] as const) {
      const reasons = [
        undefined,
        'drawn_on_operator_plan',
        'only_way_in_model',
        'only_confirmed_way',
      ] as const;
      const texts = reasons.map((reason) => viaPaidAreaNotice(locale, ['X'], reason));
      expect(new Set(texts).size).toBe(4);
      for (const text of texts) {
        expect(text).toMatch(/未核实。$|未確認です。$|not verified\.$/u);
      }
    }
  });

  it('credits each drawn way to a map of the company whose area it is', () => {
    const maps = [
      ...(ikebukuroHubDataset.paidAreaWays ?? []),
      ...(shinagawaHubDataset.paidAreaWays ?? []),
    ];
    expect(
      maps.map(({ fareZone, sourceIds }) => [
        fareZone,
        ...sourceIds.map((id) => id.split(':').at(-1)),
      ]),
    ).toEqual([
      ['paid:seibu', 'seibu-map'],
      ['paid:tobu', 'tobu-map'],
      ['paid:jr-east', 'jr-east-map'],
    ]);
  });
});
