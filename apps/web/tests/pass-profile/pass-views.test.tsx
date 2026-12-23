import { act, configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PassService } from '../../src/features/passes/pass-engine.ts';
import { setPassService } from '../../src/features/passes/pass-service.ts';
import { useTrip } from '../../src/features/passes/trip-store.ts';
import { renderApp } from '../render-app.tsx';
import { passEngine } from './engine.ts';
import { osakaToKyoto } from './pass-trips.ts';

// The whole app and the published network are loaded; with other suites running, that takes a while.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 10_000 });
afterAll(() => configure({ asyncUtilTimeout: 1_000 }));

const by = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (found === null) {
    throw new Error(`nothing matches ${selector}`);
  }
  return found;
};

beforeEach(() => {
  localStorage.clear();
  setPassService(passEngine);
  useTrip.getState().clear();
});
afterEach(() => setPassService(undefined));

describe('pass list and terms', () => {
  it('lists all passes and opens the terms at a URL of their own', async () => {
    const app = await renderApp('/?module=journey&view=passes&lang=zh-CN');
    await waitFor(() => expect(document.querySelectorAll('li[data-pass-id]')).toHaveLength(17));
    await userEvent.click(
      within(by('li[data-pass-id$="japan-rail-pass-ordinary-7"]')).getByRole('link'),
    );
    await waitFor(() => expect(app.searchStr()).toContain('pass='));
    const heading = await screen.findByRole('heading', {
      name: '日本铁路通票 连续 7 天 · 普通车厢',
    });
    expect(document.activeElement).toBe(heading);
    expect(by('[data-pass-prices]').textContent).toContain('53,000');
    expect(by('article[data-pass-id]').textContent).toContain('JR 集团');
    await userEvent.click(screen.getByRole('link', { name: /返回通票一览/ }));
    await waitFor(() => expect(app.searchStr()).not.toContain('pass='));
  });

  it('shows an unverified price and an unknown condition as such', async () => {
    await renderApp(
      '/?module=journey&view=passes&pass=sk:pass:jp:kansai-railway-pass-lite-2&lang=zh-CN',
    );
    await screen.findByRole('heading', { name: /KANSAI RAILWAY PASS LITE/ });
    const child = [...document.querySelectorAll('[data-pass-prices] li')].find((row) =>
      row.textContent?.includes('儿童'),
    );
    expect(child?.querySelector('[data-honesty="unknown"]')).not.toBeNull();
    expect(child?.textContent).not.toMatch(/(^|\D)0 日元/);
    expect(
      document.querySelector('[data-honesty="unverified"][aria-label*="购买资格"]'),
    ).not.toBeNull();
  });

  it('keeps the passes in Kanto, without the views of the Kansai rides', async () => {
    await renderApp('/?module=journey&region=kanto&view=passes&lang=ja');
    await waitFor(() => expect(document.querySelectorAll('li[data-pass-id]')).toHaveLength(17));
    expect(document.querySelector('[data-journey-tab="footprint"]')).toBeNull();
    await userEvent.click(by('[data-pass-link="payback"]'));
    expect((await screen.findByRole('note')).textContent).toContain('関西だけ');
  });

  it('says why it could not load, and tries again', async () => {
    let failing = true;
    setPassService({
      ...passEngine,
      catalogue: () => (failing ? Promise.reject(new Error('offline')) : passEngine.catalogue()),
    });
    await renderApp('/?module=journey&view=passes&lang=en');
    expect((await screen.findByRole('alert')).textContent).toContain('offline');
    failing = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(document.querySelectorAll('li[data-pass-id]')).toHaveLength(17));
  });
});

describe('break-even comparison', () => {
  const open = async (service: Partial<PassService> = {}) => {
    setPassService({ ...passEngine, ...service });
    const entry = await osakaToKyoto('2026-12-24');
    act(() => useTrip.getState().add([entry]));
    await renderApp('/?module=journey&view=payback&lang=zh-CN');
    await waitFor(() => expect(document.querySelector('[data-comparison]')).not.toBeNull());
  };

  it('compares what is known and gives no verdict on what is not', async () => {
    await open();
    expect(by('[data-option="single"]').textContent).toContain('580');
    const wide = by('[data-option$="kansai-wide-area-pass-5"]');
    expect(wide.textContent).toContain('多付 11,420 日元');
    expect(wide.textContent).toContain('以符合购买资格为前提');
    // The price of the Japan Rail Pass depends on the channel, which is still open.
    const jrp = by('[data-option$="japan-rail-pass-ordinary-7"]');
    expect(jrp.querySelector('[data-saving=""]')?.textContent).toContain('无法比较');
    expect(jrp.textContent).toContain('请先选购买渠道');
    expect(jrp.querySelector('[data-honesty="unknown"]')).not.toBeNull();
    // Passes of no use are named, but get no amounts.
    expect(document.querySelector('[data-option*="tokyo-subway-ticket"]')).toBeNull();
    expect(by('[data-useless]').textContent).toContain('东京地铁通票');

    await userEvent.selectOptions(screen.getByLabelText('购买渠道'), 'official_online');
    await waitFor(() =>
      expect(by('[data-option$="japan-rail-pass-ordinary-7"]').textContent).toContain('50,000'),
    );
  });

  it('gives no difference to someone who may not buy the pass', async () => {
    await open();
    const passport = within(by('[data-statement="foreign_passport"]'));
    await userEvent.click(passport.getByRole('radio', { name: '否' }));
    await waitFor(() =>
      expect(by('[data-option$="kansai-wide-area-pass-5"]').textContent).toContain('不能购买'),
    );
    expect(
      by('[data-option$="kansai-wide-area-pass-5"]').querySelector('[data-saving=""]'),
    ).not.toBeNull();
  });

  it('waits for the train of a ride from the log', async () => {
    const entry = await osakaToKyoto('2026-12-24');
    const [ride] = entry.rides;
    if (ride === undefined) {
      throw new Error('no ride');
    }
    const [trains = []] = await passEngine.rideServices([ride], entry.date);
    act(() =>
      useTrip
        .getState()
        .add([{ ...entry, source: 'record', trains, rides: [{ ...ride, serviceCategory: '' }] }]),
    );
    await renderApp('/?module=journey&view=payback&lang=zh-CN');
    expect((await screen.findByText(/还没有选列车/)).textContent).toContain('1');
    await userEvent.selectOptions(screen.getByLabelText('乘坐的列车'), '新快速');
    await waitFor(() => expect(document.querySelector('[data-comparison]')).not.toBeNull());
  });

  it('does not trust a damaged saved trip', async () => {
    localStorage.setItem(
      'senkiro.pass-trip.v1',
      JSON.stringify({ state: { entries: [{ id: 1 }], conditions: {} }, version: 0 }),
    );
    await act(async () => useTrip.persist.rehydrate());
    expect(useTrip.getState().entries).toEqual([]);
  });
});
