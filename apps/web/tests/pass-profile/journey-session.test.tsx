import type { ConfirmJourneyRidesInput } from '@senkiro/contracts';
import { openJourneyStore } from '@senkiro/journey-store';
import type { LocalDbDriver } from '@senkiro/local-db';
import { ensureInstallationId } from '@senkiro/local-db';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getWebJourneySession } from '../../src/features/journey/web-journey-session.ts';
import { PROFILE_MESSAGES } from '../../src/features/profile/profile-messages.ts';
import { syncServerOrigin } from '../../src/features/profile/sync-server.ts';
import { renderApp } from '../render-app.tsx';
import { testRide } from './rides.ts';

const shared = vi.hoisted(() => ({ driver: null as unknown }));
vi.mock('@senkiro/local-db/web', () => ({ openWebLocalDb: async () => shared.driver }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('keeps the rides of an installation that used the shared node ID', async () => {
  const driver: LocalDbDriver = await openNodeLocalDb();
  shared.driver = driver;
  const legs = (name: string): ConfirmJourneyRidesInput => ({
    confirmationKey: name,
    travelDate: '2026-12-03',
    legs: [testRide(name)],
  });
  const before = await openJourneyStore(driver, { nodeId: 'web_journey' });
  expect((await before.confirmRides(legs('before'))).ok).toBe(true);

  const { access, query } = await getWebJourneySession();
  expect((await access.confirmRides(legs('after'))).ok).toBe(true);
  const journey = await access.readJourney(query);
  expect(journey.ok && journey.value.timeline.map(({ ride }) => ride.id).sort()).toEqual([
    'sk:ride:kansai:after',
    'sk:ride:kansai:before',
  ]);

  const installationId = await ensureInstallationId(driver);
  const nodes = (await driver.execute('SELECT hlc FROM sync_oplog ORDER BY hlc')).map(([hlc]) =>
    String(hlc).split('-').at(-1),
  );
  expect(nodes).toEqual(['web_journey', installationId]);
  expect(installationId).not.toMatch(/^web_/);
}, 30_000);

it('is local only without a server address: no form, no request', async () => {
  vi.stubEnv('VITE_SENKIRO_API_URL', '');
  const request = vi.spyOn(globalThis, 'fetch');
  await renderApp('/?module=profile');
  expect(
    await screen.findByText(PROFILE_MESSAGES['zh-CN'].localOnly, {}, { timeout: 15_000 }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(document.querySelector('[data-sync-status]')).toBeNull();
  expect(request).not.toHaveBeenCalled();
}, 30_000);

it('takes only web addresses for the server', () => {
  for (const value of ['', '  ', 'api', 'javascript:alert(1)']) {
    vi.stubEnv('VITE_SENKIRO_API_URL', value);
    expect(syncServerOrigin()).toBeNull();
  }
  vi.stubEnv('VITE_SENKIRO_API_URL', 'https://api.example.org/');
  expect(syncServerOrigin()).toBe('https://api.example.org');
});
