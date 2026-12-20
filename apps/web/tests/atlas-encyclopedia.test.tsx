/**
 * SENKIRO Atlas encyclopedia (P1-S2 M3): line / station / complex / through-service entries
 * driven by `useAppSearch()`, honest unknowns, the anti-merge exclusion list, and the two
 * deep links between the atlas and the in-station explorer (spec §5.2).
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { MESSAGES } from '../src/i18n/messages.ts';
import type { ShellSlots, StationExplorerSlotProps } from '../src/slots/slots.tsx';
import { KANSAI_FIXTURE_PROVIDER } from './fixtures/atlas-bundle.ts';
import { renderApp } from './render-app.tsx';

const zh = MESSAGES['zh-CN'];
const en = MESSAGES.en;
const ja = MESSAGES.ja;
const SLOTS: ShellSlots = { atlasDataSource: KANSAI_FIXTURE_PROVIDER };

const SHINKANSEN = 'sk:line:kansai:jr-central-tokaido-shinkansen';
const KARASUMA = 'sk:line:kansai:kyoto-subway-karasuma';
const HANKYU_KYOTO = 'sk:line:kansai:hankyu-kyoto';
const KAWARAMACHI = 'sk:station:kansai:hankyu-kyoto-kawaramachi';
const TAKEDA = 'sk:station:kansai:kyoto-subway-takeda';
const KYOTO = 'sk:complex:kansai:kyoto';

let consoleError: MockInstance<typeof console.error>;
beforeEach(() => {
  consoleError = vi.spyOn(console, 'error');
});
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

async function entry(kind: 'line' | 'station' | 'complex'): Promise<HTMLElement> {
  return waitFor(() => {
    const found = document.querySelector<HTMLElement>(`[data-atlas-entry="${kind}"]`);
    if (found === null) {
      throw new Error(`no ${kind} entry yet`);
    }
    return found;
  });
}

const param = (searchStr: string, key: string) => new URLSearchParams(searchStr).get(key);

describe('line entry', () => {
  it('opens from a shared link with operator, class, distance and stops, and no empty status section', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(`/?lang=en&line=${SHINKANSEN}`, SLOTS);
    const view = await entry('line');
    // The panel opened by itself because the URL names an entity.
    expect(screen.getByRole('dialog', { name: 'SENKIRO Atlas' })).toContainElement(view);
    // No station-number prefix on record: the line symbol shows the name only, no "?" and no
    // "unverified" (P3.5-W4-S2 stage 2).
    const symbol = within(view).getByRole('img', { name: 'Tokaido Shinkansen' });
    expect(symbol).toHaveAttribute('data-symbol-source', 'fallback');
    expect(symbol).not.toHaveTextContent('?');
    expect(view).toHaveTextContent('JR Central');
    expect(view).toHaveTextContent(en.atlas.entry.lineClasses.shinkansen);
    expect(view.querySelector('[data-operating-km]')).toHaveAttribute('data-operating-km', '39');
    expect(view).toHaveTextContent('39 km (sum of 1 sections)');
    // No live status data exists, so the section is left out (P3.5-W4-S2), not shown empty.
    expect(view.querySelector('[data-operational-status]')).toBeNull();
    expect(view.querySelector('[data-entry-section="status"]')).toBeNull();
    expect(view).not.toHaveTextContent(en.atlas.entry.operationalUnavailable);
    expect(
      within(view).getByRole('button', { name: /Data nature: Synthetic/ }),
    ).toBeInTheDocument();

    const stops = view.querySelectorAll('[data-entry-section="sequence"] [data-station-link]');
    expect([...stops].map((stop) => stop.textContent)).toEqual([
      'Kyoto Station (Tokaido Shinkansen)',
      'Shin-Osaka (Tokaido Shinkansen)',
    ]);
    await user.click(
      within(view).getByRole('button', { name: 'Show station: Shin-Osaka (Tokaido Shinkansen)' }),
    );
    await waitFor(() =>
      expect(param(searchStr(), 'station')).toBe('sk:station:kansai:jr-central-shinosaka'),
    );
    expect(param(searchStr(), 'line')).toBeNull();
  });

  it('leaves out the distance when any section lacks one, and shows the through service', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(`/?lang=ja&line=${KARASUMA}`, SLOTS);
    const view = await entry('line');
    expect(view.querySelector('[data-operating-km]')).toBeNull();
    expect(view).not.toHaveTextContent(ja.atlas.entry.operatingKm);
    const through = view.querySelector<HTMLElement>('[data-entry-section="through"]');
    expect(through).toHaveTextContent('近鉄京都線・烏丸線 直通');
    expect(through).toHaveTextContent('近畿日本鉄道 / 京都市営地下鉄');
    if (through === null) {
      throw new Error('no through section');
    }
    await user.click(within(through).getByRole('button', { name: '竹田' }));
    await waitFor(() => expect(param(searchStr(), 'station')).toBe(TAKEDA));
  });
});

describe('station entry', () => {
  it('shows the code badge, lines, real complex and the transfer gate type', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(`/?station=${KAWARAMACHI}`, SLOTS);
    const view = await entry('station');
    expect(view).toHaveTextContent('京都河原町');
    expect(view.querySelector('[data-station-code]')).toHaveAttribute('data-station-code', 'HK-86');
    expect(within(view).getByRole('img', { name: '阪急京都本线，站号 HK86' })).toBeInTheDocument();
    expect(view.querySelector(`[data-complex-link]`)).toHaveTextContent('四条河原町');
    expect(view.querySelector('[data-gate-type="out_of_gate"]')).toHaveTextContent(
      zh.atlas.entry.gate.out_of_gate,
    );
    // Not a Kyoto complex member, so no hub entry here.
    expect(view.querySelector('[data-enter-hub]')).toBeNull();
    await user.click(view.querySelector('[data-line-link]') as HTMLElement);
    await waitFor(() => expect(param(searchStr(), 'line')).toBe(HANKYU_KYOTO));
    expect(param(searchStr(), 'station')).toBeNull();
  });

  it('shows no complex row for a standalone station and lists its through service', async () => {
    await renderApp(`/?lang=en&station=${TAKEDA}`, SLOTS);
    const view = await entry('station');
    expect(view.querySelector('[data-station-standalone]')).toBeNull();
    expect(view.querySelector('[data-entry-section="complex"]')).toBeNull();
    expect(view).not.toHaveTextContent(en.atlas.entry.standalone);
    expect(view.querySelector('[data-through-id]')).toHaveAttribute(
      'data-through-id',
      'sk:through:kansai:kintetsu-kyoto-kyoto-subway-karasuma',
    );
  });

  it('leaves out an unverified station number instead of guessing one', async () => {
    await renderApp('/?lang=en&station=sk:station:kansai:jr-west-kyoto', SLOTS);
    const view = await entry('station');
    expect(view.querySelector('[data-station-code]')).toBeNull();
    expect(
      within(view).queryByRole('note', { name: 'Station number: unverified' }),
    ).not.toBeInTheDocument();
    expect(view.querySelector('[data-enter-hub="kyoto"]')).not.toBeNull();
  });
});

describe('complex entry', () => {
  it('lists the four members and prominently what Kyoto Station does not include', async () => {
    await renderApp(`/?complex=${KYOTO}`, SLOTS);
    const view = await entry('complex');
    expect(view).toHaveTextContent('京都站');
    expect(view).toHaveTextContent('4 站 · 4 社');
    expect(
      view.querySelectorAll('[data-entry-section="members"] [data-station-link]'),
    ).toHaveLength(4);
    const excluded = within(view).getByRole('note', { name: zh.atlas.entry.excluded });
    expect(excluded).toHaveTextContent('以下车站不属于京都站，请勿混同');
    // §7.2: linked stations show their own bundle name, not the raw `name`.
    expect(excluded).toHaveTextContent('京都河原町');
    expect(excluded).toHaveTextContent('祇园四条');
    expect(excluded).not.toHaveTextContent('阪急 京都河原町駅');
    expect(excluded.querySelector(`[data-excluded-station="${KAWARAMACHI}"]`)).not.toBeNull();
    const gates = [...view.querySelectorAll('[data-gate-type]')].map((node) =>
      node.getAttribute('data-gate-type'),
    );
    expect(gates).toEqual(['in_gate', 'out_of_gate', 'unknown']);
  });

  it('enters the in-station guide: hub + complex in the URL, hub panel open', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(`/?lang=en&complex=${KYOTO}`, SLOTS);
    const view = await entry('complex');
    // Kyoto has a published in-station model since P1-W2: no "being built" hint.
    expect(view).not.toHaveTextContent(en.atlas.entry.hubPending);
    await user.click(
      within(view).getByRole('button', { name: /Open the in-station 3D\/2D guide/ }),
    );
    await waitFor(() => expect(param(searchStr(), 'hub')).toBe('kyoto'));
    expect(param(searchStr(), 'complex')).toBe(KYOTO);
    const hub = await screen.findByRole('dialog', { name: 'Kyoto' });
    // This test mounts no explorer slot, so the panel says the slot is not connected.
    expect(hub).toHaveTextContent(en.hubs.slotPendingBody);
    expect(hub).not.toHaveTextContent(en.hubs.phase1Body);
  });

  it('jumps from an excluded station to its own entry', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(`/?complex=${KYOTO}`, SLOTS);
    const view = await entry('complex');
    await user.click(within(view).getByRole('button', { name: '京都河原町' }));
    await waitFor(() => expect(param(searchStr(), 'station')).toBe(KAWARAMACHI));
    expect(param(searchStr(), 'complex')).toBeNull();
    const stationView = await entry('station');
    expect(stationView.querySelector('[data-complex-link]')).toHaveTextContent('四条河原町');
    // Excluded station is not a member of Kyoto, so back goes to search rather than Kyoto.
    expect(stationView.querySelector('[data-back-to-complex]')).toBeNull();
  });

  it('remembers parent complex when drilling down to a member and returns to it', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(`/?complex=${KYOTO}`, SLOTS);
    const view = await entry('complex');
    expect(view.querySelector('[data-complex-operators]')).toHaveTextContent('JR西日本');
    await user.click(
      view.querySelector('[data-station-link="sk:station:kansai:jr-west-kyoto"]') as HTMLElement,
    );
    await waitFor(() =>
      expect(param(searchStr(), 'station')).toBe('sk:station:kansai:jr-west-kyoto'),
    );
    const stationView = await entry('station');
    expect(stationView.querySelector('[data-services-unrecorded]')).toBeNull();
    expect(stationView.querySelector('[data-entry-section="services"]')).toBeNull();
    const backBtn = stationView.querySelector('[data-back-to-complex]') as HTMLElement;
    expect(backBtn).toHaveAttribute('data-back-to-complex', KYOTO);
    await user.click(backBtn);
    await waitFor(() => expect(param(searchStr(), 'complex')).toBe(KYOTO));
    expect(param(searchStr(), 'station')).toBeNull();
  });
});

describe('exclusion reasons in three languages (contract §7.2)', () => {
  function reasons(view: HTMLElement): Map<string, { text: string; locale: string | null }> {
    const out = new Map<string, { text: string; locale: string | null }>();
    for (const item of view.querySelectorAll<HTMLElement>('[data-excluded-station]')) {
      const reason = item.querySelector<HTMLElement>('[data-exclusion-reason]');
      out.set(item.getAttribute('data-excluded-station') ?? '', {
        text: reason?.textContent ?? '',
        locale: reason?.getAttribute('data-reason-locale') ?? null,
      });
    }
    return out;
  }

  it.each([
    ['zh-CN', '［夹具］距 JR 京都站约 2.3 km 东北'],
    ['ja', '［夹具］JR京都駅の北東約 2.3 km'],
    ['en', '[fixture] About 2.3 km north-east of JR Kyoto'],
  ] as const)('shows the %s reason from reasonNames', async (lang, expected) => {
    await renderApp(`/?lang=${lang}&complex=${KYOTO}`, SLOTS);
    const view = await entry('complex');
    expect(reasons(view).get(KAWARAMACHI)).toEqual({ text: expected, locale: lang });
  });

  it('falls back per §2 when a language is missing', async () => {
    await renderApp(`/?lang=en&complex=${KYOTO}`, SLOTS);
    const view = await entry('complex');
    expect(reasons(view).get('sk:station:kansai:keihan-gion-shijo')).toEqual({
      text: '［夹具］鸭川东岸，约 2.4 km 东北',
      locale: 'zh-CN',
    });
  });

  it('shows the original reason when reasonNames is absent or all-null', async () => {
    await renderApp(`/?lang=ja&complex=${KYOTO}`, SLOTS);
    const view = await entry('complex');
    const shown = reasons(view);
    expect(shown.get('sk:station:kansai:hankyu-karasuma')).toEqual({
      text: 'Shijo-Karasuma group, two subway stops north',
      locale: 'original',
    });
    expect(shown.get('sk:station:kansai:keihan-shichijo')).toEqual({
      text: 'About 1.1 km east, on the east bank of the Kamo river',
      locale: 'original',
    });
    // Shichijo is not in the fixture bundle, so the raw exclusion name is shown.
    const shichijo = view.querySelector(
      '[data-excluded-station="sk:station:kansai:keihan-shichijo"] strong',
    );
    expect(shichijo).toHaveTextContent('京阪 七条駅');
  });
});

describe('entry navigation', () => {
  it('reports an ID missing from the bundle without guessing', async () => {
    await renderApp('/?lang=en&station=sk:station:kansai:jr-west-shinosaka', SLOTS);
    const view = await entry('station');
    expect(view.querySelector('[data-entry-missing]')).toHaveTextContent(
      'sk:station:kansai:jr-west-shinosaka is not in the current data bundle',
    );
  });

  it('goes back to search and clears the selection from the URL', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(`/?lang=en&line=${HANKYU_KYOTO}`, SLOTS);
    const view = await entry('line');
    await user.click(within(view).getByRole('button', { name: /Back to search/ }));
    await waitFor(() => expect(searchStr()).toBe('?lang=en'));
    expect(await screen.findByRole('searchbox')).toBeInTheDocument();
  });
});

function ExternalLineExplorer({ onNavigateExternalLine }: StationExplorerSlotProps) {
  return (
    <button type="button" onClick={() => onNavigateExternalLine?.(HANKYU_KYOTO)}>
      Hankyu Kyoto Line
    </button>
  );
}

describe('in-station → atlas (spec §5.2.3)', () => {
  it('opens the line entry next to the still-open hub preview', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/?module=journey&hub=umeda&lang=en', {
      ...SLOTS,
      stationExplorer: ExternalLineExplorer,
    });
    const hub = await screen.findByRole('dialog', { name: 'Umeda' });
    await user.click(within(hub).getByRole('button', { name: 'Hankyu Kyoto Line' }));
    const view = await entry('line');
    expect(view).toHaveTextContent('Hankyu Kyoto Main Line');
    expect(param(searchStr(), 'line')).toBe(HANKYU_KYOTO);
    expect(param(searchStr(), 'hub')).toBe('umeda');
    expect(screen.getByRole('dialog', { name: 'Umeda' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'SENKIRO Atlas' })).toContainElement(view);
  });
});
