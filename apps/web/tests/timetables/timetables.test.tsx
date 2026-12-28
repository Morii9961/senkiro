import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_COPY } from '../../src/features/route/route-messages.ts';
import { TIMETABLE_CATALOG, type TimetableOperator } from '../../src/modules/timetables/catalog.ts';
import { timetableUrl } from '../../src/modules/timetables/load-timetable.ts';
import {
  clockOf,
  japanNow,
  nextDayOf,
  serviceDayOf,
  serviceMoment,
} from '../../src/modules/timetables/service-day.ts';
import { TIMETABLE_COPY } from '../../src/modules/timetables/timetable-messages.ts';
import { KANSAI_FIXTURE_PROVIDER } from '../fixtures/atlas-bundle.ts';
import { renderApp } from '../render-app.tsx';
import {
  fixtureTimetable,
  ok,
  restorePinnedIndexes,
  serveTimetables,
  stationId,
} from './fixture.ts';

const PUBLISHED = import.meta.glob<unknown>('../../../../packages/data-japan/timetables/*.json', {
  eager: true,
  import: 'default',
});

configure({ asyncUtilTimeout: 10_000 });

const copy = TIMETABLE_COPY['zh-CN'];
const slots = { atlasDataSource: KANSAI_FIXTURE_PROVIDER };
const OPERATORS = ['toei', 'kobe', 'nagoya', 'fukuoka'] as const;

beforeAll(async () => {
  await import('../../src/modules/RoutePage.tsx');
  await import('../../src/modules/timetables/StationTimetable.tsx');
});

beforeEach(() => {
  serveTimetables();
});

afterEach(() => {
  vi.unstubAllGlobals();
  restorePinnedIndexes();
});

const trainIds = (scope: ParentNode, selector: string) =>
  [...scope.querySelectorAll(selector)].map((node) => node.getAttribute('data-train-id'));

async function find(selector: string): Promise<HTMLElement> {
  return waitFor(() => {
    const node = document.querySelector<HTMLElement>(selector);
    expect(node).not.toBeNull();
    return node as HTMLElement;
  });
}

describe('catalogue', () => {
  it.each(OPERATORS)('pins the published index and source of %s', (operator) => {
    const read = (name: string) =>
      PUBLISHED[`../../../../packages/data-japan/timetables/${name}.json`];
    restorePinnedIndexes();
    expect(TIMETABLE_CATALOG[operator].index).toEqual(read(operator));
    expect((read('sources') as Record<string, unknown>)[operator]).toMatchObject(
      TIMETABLE_CATALOG[operator].source,
    );
    const listed = new Set(TIMETABLE_CATALOG[operator].lines.flatMap((line) => line.stationIds));
    expect(listed).toEqual(new Set(Object.keys(TIMETABLE_CATALOG[operator].stations)));
  });

  it('reads packs below the site or from the mounted host', () => {
    const { version } = TIMETABLE_CATALOG.kobe.index;
    expect(timetableUrl('kobe', 'https://site.test/?a=1', '')).toBe(
      `https://site.test/timetable-packs/kobe/${version}/service.json`,
    );
    expect(timetableUrl('kobe', 'https://site.test/', 'https://cdn.test/p')).toBe(
      `https://cdn.test/p/timetables/kobe/${version}/service.json`,
    );
  });
});

describe('service day', () => {
  it('counts the hours after midnight to the day before', () => {
    expect(serviceMoment('2027-01-01', '00:20')).toEqual({ date: '2026-12-31', time: '24:20' });
    expect(serviceMoment('2026-12-28', '04:00')).toEqual({ date: '2026-12-28', time: '04:00' });
    expect(clockOf('24:20:00')).toEqual({ text: '0:20', nextDay: true });
    expect(japanNow(new Date('2026-12-28T15:05:00Z'))).toEqual({
      date: '2026-12-29',
      time: '00:05',
    });
  });

  it('separates verified New Year days, excluded days and later winters', () => {
    const fukuoka = fixtureTimetable('fukuoka');
    expect(serviceDayOf(fukuoka, '2026-12-30')).toMatchObject({ newYear: 'verified' });
    expect([...serviceDayOf(fukuoka, '2026-12-30').kinds.values()]).toContain('holiday');
    expect(serviceDayOf(fukuoka, '2026-12-31').excluded).toBe(true);
    expect(serviceDayOf(fukuoka, '2027-12-30').newYear).toBe('unverified');
    expect(serviceDayOf(fixtureTimetable('toei'), '2028-01-05').expired).toBe(true);
    expect(serviceDayOf(fukuoka, '2028-01-05').expired).toBe(false);
  });

  it('skips the New Year days when it looks for an ordinary day', () => {
    expect(nextDayOf('2026-12-28', 'weekday')).toBe('2026-12-28');
    expect(nextDayOf('2026-12-29', 'weekday')).toBe('2027-01-04');
    expect(nextDayOf('2026-12-28', 'holiday')).toBe('2027-01-10');
  });
});

const from = stationId('kobe', '新長田');
const to = stationId('kobe', '和田岬');
const kobe = (rest: string) => `/?module=route&region=kansai&from=${from}&to=${to}&${rest}`;

describe('train lookup on the Route page', () => {
  it('opens a Kobe link with the next and last train, times as published', async () => {
    await renderApp(kobe('date=2026-12-28&time=10:00'), slots);
    const next = await find('[data-train="next"]');
    expect(next).toHaveAttribute('data-train-id', 'k2');
    expect(next).toHaveTextContent('12:00→12:08');
    expect(next).toHaveTextContent('往和田岬方向');
    expect(next).not.toHaveTextContent(copy.arrives);
    const last = await find('[data-train="last"]');
    expect(last).toHaveAttribute('data-train-id', 'k3');
    expect(last).toHaveTextContent(`0:10${copy.nextDay}`);
    expect(document.querySelector('[data-single-times]')).not.toBeNull();
    expect(document.querySelector('[data-day-kind="weekday"]')).not.toBeNull();
    const source = await find('[data-timetable-source="kobe"]');
    expect(source).toHaveTextContent('神戸市交通局');
    expect(source).toHaveTextContent('CC BY 2.1 JP');
    expect(source.querySelector('[data-checked-on="2026-12-26"]')).not.toBeNull();
    expect(source.querySelector('[data-valid-from="2026-03-14"]')).not.toBeNull();
  });

  it('uses the holiday trains on a verified New Year day', async () => {
    await renderApp(kobe('date=2026-12-30&time=10:00'), slots);
    expect(await find('[data-train="next"]')).toHaveAttribute('data-train-id', 'k4');
    expect(document.querySelector('[data-new-year="verified"]')).not.toBeNull();
  });

  it('searches the evening before for a time after midnight', async () => {
    await renderApp(kobe('date=2026-12-29&time=00:05'), slots);
    expect(await find('[data-train="next"]')).toHaveAttribute('data-train-id', 'k3');
    expect(document.querySelector('[data-early-hours="2026-12-28"]')).not.toBeNull();
  });

  it('says that the last train has left, and warns about an old check', async () => {
    await renderApp(kobe('date=2027-05-10&time=23:59'), slots);
    expect(await find('[data-train="next"]')).toHaveAttribute('data-train-id', 'k3');
    expect(document.querySelector('[data-timetable-stale="135"]')).not.toBeNull();
    fireEvent.change(screen.getByLabelText(copy.date), { target: { value: '2027-05-09' } });
    expect(await find('[data-timetable-state="none-left"]')).toBeVisible();
    expect(await find('[data-train="last"]')).toHaveAttribute('data-train-id', 'k4');
  });

  it('finds Toei trains in Kanto with arrival, departure and stops', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(
      '/?module=route&region=kanto&date=2026-12-28&time=09:00',
      slots,
    );
    await user.click(
      await screen.findByRole('button', { name: ROUTE_COPY['zh-CN'].state.openTimetable }),
    );
    await user.selectOptions(screen.getByLabelText(copy.from), stationId('toei', '日本橋'));
    await user.selectOptions(screen.getByLabelText(copy.to), stationId('toei', '新橋'));
    const next = await find('[data-train="next"]');
    expect(next).toHaveTextContent('9:21发车→9:25到达');
    expect(next).toHaveTextContent('往泉岳寺方向');
    expect(next).toHaveTextContent('4 分钟');
    expect(searchStr()).toContain('toei-nihombashi');
    await user.selectOptions(screen.getByLabelText(copy.to), stationId('toei', '六本木'));
    expect(await find('[data-timetable-state="no-direct"]')).toBeVisible();
  });

  it.each<[string, (operator: TimetableOperator) => Response | null]>([
    ['offline', () => null],
    ['without the pack', () => new Response('Not found', { status: 404 })],
    ['with a page in its place', () => new Response('<!doctype html>')],
  ])('shows no trains %s, and loads them on retry', async (_, broken) => {
    serveTimetables(broken);
    const user = userEvent.setup();
    await renderApp(kobe('date=2026-12-28&time=10:00'), slots);
    const alert = await find('[data-timetable-state="unavailable"]');
    expect(document.querySelector('[data-train-id]')).toBeNull();
    expect(within(alert).getByRole('link')).toHaveAttribute(
      'href',
      TIMETABLE_CATALOG.kobe.source.url,
    );
    // The other lookups are still there.
    expect(screen.getByRole('radio', { name: ROUTE_COPY['zh-CN'].form.plan })).toBeEnabled();
    serveTimetables(ok);
    await user.click(within(alert).getByRole('button', { name: copy.retry }));
    expect(await find('[data-train="next"]')).toBeVisible();
  });

  it('downloads nothing until the timetable is opened', async () => {
    const fetched = serveTimetables();
    await renderApp('/?module=route&region=kansai', slots);
    await find('[data-route-planner]');
    expect(fetched.mock.calls.filter(([url]) => String(url).includes('timetable-packs'))).toEqual(
      [],
    );
  });
});

describe('station departures in the Atlas', () => {
  const station = (operator: TimetableOperator, name: string, rest: string) =>
    `/?module=atlas&region=kansai&station=${stationId(operator, name)}&${rest}`;

  it('groups Fukuoka trains by direction and leaves missing arrivals blank', async () => {
    const user = userEvent.setup();
    await renderApp(station('fukuoka', '博多', 'date=2027-01-06'), slots);
    await find('[data-station-timetable="fukuoka"] [data-board]');
    const boards = [...document.querySelectorAll('[data-board]')];
    expect(boards.map((board) => trainIds(board, '[data-train-id]'))).toEqual([['f1'], ['f2']]);
    expect(boards[0]).toHaveTextContent('往姪浜方向');
    const cells = (name: string) =>
      [
        ...(boards[0]?.querySelectorAll(`[data-stop="${stationId('fukuoka', name)}"] td`) ?? []),
      ].map((cell) => cell.textContent);
    expect(cells('天神')).toEqual(['', '6:06']);
    expect(cells('姪浜')).toEqual(['6:20', '']);
    expect(document.querySelector('[data-timetable-limits="trains"]')).not.toBeNull();
    await user.click(await find('[data-day-button="saturday"]'));
    await waitFor(() => expect(trainIds(document, '[data-train-id]')).toEqual(['f3']));
  });

  it('shows Nagoya boards as printed, without trains or arrivals', async () => {
    await renderApp(station('nagoya', '栄', 'date=2026-12-28'), slots);
    const board = await find('[data-board="n1"]');
    expect(board).toHaveTextContent('栄駅 （名古屋・高畑方面）');
    expect(board.querySelector('[data-board-legend]')).toHaveTextContent('岩…岩塚行');
    expect(
      [...board.querySelectorAll('td time')].map((time) => time.getAttribute('data-service-time')),
    ).toEqual(['05:36:00', '05:46:00', '24:20:00']);
    expect(trainIds(document, '[data-train-id]')).toEqual([]);
    expect(document.querySelector('[data-timetable-limits="boards"]')).not.toBeNull();
    expect(document.querySelector('[data-valid-from="unknown"]')).not.toBeNull();
  });

  it('does not call an unverified day a suspension', async () => {
    await renderApp(station('nagoya', '栄', 'date=2026-12-30'), slots);
    expect(await find('[data-timetable-state="excluded"]')).toHaveTextContent(copy.excluded);
    expect(document.querySelector('[data-board]')).toBeNull();
  });

  it('is reached from the Atlas search, and other unknown stations stay unknown', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/', slots);
    await user.click(screen.getByRole('link', { name: /SENKIRO Atlas/ }));
    await user.type(await screen.findByRole('searchbox'), '博多');
    await user.click(await find(`[data-timetable-station="${stationId('fukuoka', '博多')}"]`));
    expect(await find('[data-station-timetable="fukuoka"]')).toBeVisible();
    expect(new URLSearchParams(searchStr()).get('station')).toBe(stationId('fukuoka', '博多'));
  });

  it('keeps «not found» for a station with no timetable', async () => {
    await renderApp('/?module=atlas&region=kansai&station=sk:station:jp:ksj-000000', slots);
    expect(await find('[data-entry-missing]')).toBeVisible();
  });
});
