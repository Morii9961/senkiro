// @vitest-environment jsdom
import { p4Fleet } from '@senkiro/rail-3d-assets/p4-fleet';
import type { PackStageProps } from '@senkiro/rolling-stock/pack-stage';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROLLING_STOCK_CATALOG } from '../../../../packages/rolling-stock/src/catalog-entry.ts';
import { getSeatLayoutBook } from '../../../../packages/rolling-stock/src/seat-layout/index.ts';
import { fleetEstimates } from '../../src/features/vehicles/fleet-estimates.ts';
import {
  FLEET_TRAINS,
  fleetTrain,
  modelledAs,
  stageCar,
} from '../../src/features/vehicles/fleet-models.ts';
import type { VehicleStageProps } from '../../src/features/vehicles/index.ts';
import { VehicleViews } from '../../src/features/vehicles/VehicleViews.tsx';

let stage: PackStageProps;
vi.mock('@senkiro/rolling-stock/pack-stage', () => ({
  PackStage: (props: PackStageProps) => {
    stage = props;
    return <div data-pack={props.car.key} data-view={props.view} />;
  },
}));

function MockStage({ seriesId }: VehicleStageProps) {
  return <div data-mock-stage={seriesId} />;
}

const PACKS = 'https://packs.example/';
const E235 = 'sk:vehicle:jp:jr-east-e235-1000';
const JR225 = 'sk:vehicle:jp:jr-west-225';

function show(id: string, props: Partial<Parameters<typeof VehicleViews>[0]> = {}) {
  const series = ROLLING_STOCK_CATALOG.find((entry) => entry.id === id);
  if (!series) {
    throw new Error(id);
  }
  return render(
    <VehicleViews
      series={series}
      theme="light"
      lang="zh-CN"
      stageComponent={MockStage}
      forceFallback={false}
      packsUrl={PACKS}
      {...props}
    />,
  );
}

const pack = () => document.querySelector<HTMLElement>('[data-pack]');
const instead = () => document.querySelector('[data-mock-stage]');
const views = () =>
  [...document.querySelectorAll('[data-vehicle-view]')].map((b) =>
    b.getAttribute('data-vehicle-view'),
  );
const car = (no: number) =>
  document.querySelector(`[data-formation-car="${no}"]`) as HTMLButtonElement;

/** The packs whose statements were all translated, with the version that was read. */
const TRANSLATED: Readonly<Record<string, string>> = {
  'jr-east-e235-1000': '2026.12.27-1',
  'jr-east-e233-0': '2026.12.27-2',
  'hankyu-9300': '2026.12.27-7',
  'jr-west-225-100': '2026.12.26-1',
  'jr-east-e259': '2026.12.26-1',
  'jr-central-n700s': '2026.12.27-1',
  'jr-west-323': '2026.12.27-5',
  'yokohama-y500': '2026.12.27-1',
  'hankyu-2300': '2026.12.27-7',
  'keihan-8000': '2026.12.27-5',
  'hanshin-1000': '2026.12.27-3',
  'jr-east-e353': '2026.12.27-1',
  'osaka-metro-400': '2026.12.27-1',
  'jr-east-e233-3000': '2026.12.27-1',
};

afterEach(() => vi.unstubAllGlobals());

describe('Phase 4 formations', () => {
  it('names a catalog entry, a model and an inside for every car', () => {
    for (const [id, train] of Object.entries(FLEET_TRAINS)) {
      expect(ROLLING_STOCK_CATALOG.some((entry) => entry.id === id)).toBe(true);
      const cars = p4Fleet[train.pack]?.cars ?? {};
      expect(new Set(train.cars.map((c) => c.no)).size).toBe(train.cars.length);
      for (const c of train.cars) {
        expect(cars[c.model], `${id} ${c.no}`).toBeDefined();
        expect(train.inside[c.model]?.saloon.length, `${id} ${c.no}`).toBeGreaterThan(0);
      }
      // Every model of the pack stands in the train under its own number.
      for (const [key, model] of Object.entries(cars)) {
        const own = train.cars.find((c) => c.number === model.number);
        expect(own?.model, `${id} ${model.number}`).toBe(key);
      }
    }
  });

  it('shows a train of the manifest that has no entry here, from outside', () => {
    const { [E235]: written, ...others } = FLEET_TRAINS;
    vi.spyOn(FLEET_TRAINS, E235 as never, 'get').mockReturnValue(undefined as never);
    expect(Object.keys(others).length).toBeGreaterThan(0);
    const train = fleetTrain(E235, 1067);
    expect(train?.cars.map((c) => c.no)).toEqual(
      Object.values(p4Fleet[written?.pack ?? '']?.cars ?? {})
        .map((c) => c.position)
        .sort((a, b) => a - b),
    );
    expect(train && stageCar(train, 4, PACKS, 'E235')).toMatchObject({
      gaugeM: 1.067,
      saloon: [],
      cab: null,
    });
    expect(fleetTrain('sk:vehicle:jp:nothing', 1067)).toBeNull();
    vi.restoreAllMocks();
  });

  it('takes addresses, sizes and checksums from the manifests', () => {
    const train = fleetTrain(E235);
    const made = train && stageCar(train, 1, PACKS, 'E235');
    const series = p4Fleet['jr-east-e235-1000'];
    expect(made?.original).toEqual({
      url: `https://packs.example/p4-fleet/jr-east-e235-1000/${series?.version}/lead.glb`,
      bytes: series?.cars.lead?.bytes,
      sha256: series?.cars.lead?.sha256,
    });
  });

  it('says whose model a car borrows', () => {
    const train = fleetTrain(E235);
    expect(train && modelledAs(train, 3)?.no).toBe(10);
    expect(train && modelledAs(train, 10)).toBeNull();
  });

  it('states every estimate of the manifests, and in Chinese not in English', () => {
    for (const { pack: key } of Object.values(FLEET_TRAINS)) {
      const { measured, assumed, omitted } = fleetEstimates(key, 'en');
      expect([...measured, ...assumed, ...omitted].sort()).toEqual(
        [...(p4Fleet[key]?.estimated ?? [])].sort(),
      );
    }
    // A newer pack may state things nobody has translated yet; those are shown in English.
    for (const [key, version] of Object.entries(TRANSLATED)) {
      if (p4Fleet[key]?.version !== version) {
        continue;
      }
      const read = Object.values(fleetEstimates(key, 'zh-CN')).flat();
      expect(read.filter((text) => p4Fleet[key]?.estimated.includes(text))).toEqual([]);
    }
    expect(fleetEstimates('jr-west-225-100', 'zh-CN').assumed.join()).toContain('0 番台的照片');
  });
});

describe('Phase 4 vehicle views', () => {
  it('shows a car of the formation from outside, inside and from the cab', async () => {
    show(E235);
    await waitFor(() => expect(pack()).not.toBeNull());
    expect(instead()).toBeNull();
    expect(views()).toEqual(['exterior', 'saloon', 'cab', 'seats']);
    expect(document.querySelectorAll('[data-formation-car]')).toHaveLength(11);

    fireEvent.click(car(3));
    expect(stage.car.title).toContain('モハE235-1301');
    expect(stage.car.key).toContain('mid-pantograph');
    expect(screen.getByText(/3 号车没有单独建模，与10 号车同型/)).toBeInTheDocument();

    // The middle cars have no cab: its view goes to the nearest car that has one.
    fireEvent.click(screen.getByRole('button', { name: '驾驶室' }));
    expect(stage.view).toBe('cab');
    expect(car(1)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(car(4));
    expect(stage.view).toBe('saloon');
  });

  it('keeps the seat map and the formation on the same car', async () => {
    show(JR225);
    await waitFor(() => expect(pack()).not.toBeNull());
    expect(views()).toEqual(['exterior', 'saloon', 'cab', 'seats']);
    expect(screen.getByText(/100 番台，车头与 0 番台不同/)).toBeInTheDocument();
    fireEvent.click(car(1));
    fireEvent.click(screen.getByRole('button', { name: '席位图' }));
    expect(document.querySelector('[data-vehicle-formation]')).toBeNull();
    expect(pack()?.parentElement).toHaveAttribute('hidden');
    fireEvent.click(screen.getByRole('button', { name: '外观' }));
    expect(car(1)).toHaveAttribute('aria-pressed', 'true');
  });

  it('numbers and turns every formation the way its seat map does', () => {
    // モハE234-1301 is one of モハE234-1300, and サロE233-24 of サロE233.
    const type = (number: string | null | undefined) => {
      const [series = '', running = '0'] = (number ?? '').replace(/C#|形/, '').split('-');
      return `${series}-${Math.floor(Number(running) / 100)}`;
    };
    for (const [id, train] of Object.entries(FLEET_TRAINS)) {
      const formation = getSeatLayoutBook(id)?.formations.find(
        (f) => f.id === train.seatFormationId,
      );
      // The E233-3000 pack also has the 5 cars that are coupled on, numbered 11 to 15.
      const cars = train.cars.slice(0, formation?.cars.length);
      expect(formation?.cars.map((c) => c.carNo)).toEqual(cars.map((c) => c.no));
      // The running numbers of the 323 come from several sets.
      if (!id.endsWith('jr-west-323')) {
        // 8551 is one of 8550形, 1252 of 1201形 and クハY512 of クハY510.
        const codes = formation?.cars.map((c) => c.modelCode ?? '') ?? [];
        const step = codes.every((c) => c.endsWith('1形')) ? 100 : 50;
        const form = (code: string) =>
          /^\d{4}形?$/.test(code) && codes.some((c) => c.endsWith('形'))
            ? String(Math.floor(Number.parseInt(code, 10) / step) * step)
            : code.replace(/(Y\d\d)\d$/, '$10');
        if (codes.some((code) => code !== '')) {
          expect(codes.map((c) => type(form(c)))).toEqual(cars.map((c) => type(form(c.number))));
        }
      }
      const first = train.ends?.[0].ja.split('・')[0] as string;
      expect(formation?.ends.left?.ja).toContain(first);
    }
  });

  it('puts the simplified body and one sentence in the place of a model it cannot get', async () => {
    show(E235);
    await waitFor(() => expect(pack()).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: '客室' }));
    act(() => stage.onState?.({ phase: 'failed', download: null, failure: 'missing' }));
    expect(instead()).not.toBeNull();
    expect(pack()).toBeNull();
    expect(views()).toEqual(['exterior', 'seats']);
    expect(within(screen.getByRole('status')).getByText(/暂时取不到/)).toBeInTheDocument();
    expect(document.querySelector('[data-vehicle-formation]')).toBeNull();
    expect(screen.queryByRole('button', { name: '再取一次' })).toBeNull();

    act(() => stage.onState?.({ phase: 'failed', download: null, failure: 'network' }));
    fireEvent.click(screen.getByRole('button', { name: '再取一次' }));
    expect(instead()).toBeNull();
    expect(pack()).not.toBeNull();
  });

  it('fetches the original with data saving on only when asked', async () => {
    vi.stubGlobal('navigator', { ...navigator, connection: { saveData: true } });
    show(E235);
    await waitFor(() => expect(pack()).not.toBeNull());
    expect(stage.autoOriginal).toBe(false);
    act(() => stage.onState?.({ phase: 'empty', download: null, failure: null }));
    expect(instead()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /下载详细车模（[\d.]+ MB）/ }));
    expect(stage.autoOriginal).toBe(true);
    expect(instead()).toBeNull();
  });

  it('leaves trains without a detailed model as they were', () => {
    show('sk:vehicle:jp:shinkansen-e5-h5');
    expect(instead()).not.toBeNull();
    expect(pack()).toBeNull();
    expect(views()).toEqual(['exterior', 'seats']);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows the simplified body when no pack address is given', () => {
    show(JR225, { packsUrl: undefined });
    expect(instead()).not.toBeNull();
    expect(views()).toEqual(['exterior', 'seats']);
  });
});
