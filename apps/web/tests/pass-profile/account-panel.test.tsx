import { openJourneyStore } from '@senkiro/journey-store';
import { ensureInstallationId, type LocalDbDriver, readSyncBinding } from '@senkiro/local-db';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { SyncTransportError } from '@senkiro/sync-client';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountPanel } from '../../src/features/profile/AccountPanel.tsx';
import { PROFILE_MESSAGES } from '../../src/features/profile/profile-messages.ts';
import { createSyncController } from '../../src/features/profile/sync-controller.ts';
import { createFakeServer, offline } from './fake-server.ts';
import { testRide } from './rides.ts';

const zh = PROFILE_MESSAGES['zh-CN'];
const API = 'http://localhost:8787';

let driver: LocalDbDriver;
const onPulled = vi.fn();

async function setUp(rides: readonly string[] = ['first']) {
  const server = createFakeServer();
  const store = await openJourneyStore(driver, { nodeId: await ensureInstallationId(driver) });
  const addRide = async (name: string) => {
    const result = await store.confirmRides({
      confirmationKey: name,
      travelDate: '2026-12-03',
      legs: [testRide(name)],
    });
    expect(result.ok).toBe(true);
  };
  for (const name of rides) {
    await addRide(name);
  }
  const clock = { now: Date.parse('2026-12-23T03:00:00Z') };
  const controller = createSyncController({
    transport: server.transport,
    accounts: server.accounts,
    openDb: async () => driver,
    releaseDb: () => undefined,
    onPulled,
    now: () => clock.now,
  });
  const show = () => render(<AccountPanel controller={controller} baseUrl={API} lang="zh-CN" />);
  const sent = () => server.requests.filter((name) => name === 'push').length;
  return { server, controller, show, sent, clock, addRide };
}

const signInAs = async (email: string) => {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText(zh.email), email);
  await user.type(screen.getByLabelText(zh.password), 'a-long-password');
  await user.click(screen.getByRole('button', { name: zh.submitSignIn }));
};
const statusIs = (status: string) =>
  waitFor(() =>
    expect(document.querySelector('[data-sync-status]')?.getAttribute('data-sync-status')).toBe(
      status,
    ),
  );

beforeEach(async () => {
  driver = await openNodeLocalDb();
  onPulled.mockClear();
});
afterEach(async () => {
  cleanup();
  await driver.close();
});

describe('signing in', () => {
  it('offers only the methods of the server', async () => {
    const { server, show } = await setUp();
    server.methods = { signUp: false, emailAndPassword: false, passkey: true, oauth: ['github'] };
    show();
    expect(await screen.findByRole('button', { name: '用 GitHub 继续' })).toBeInTheDocument();
    expect(screen.queryByLabelText(zh.email)).toBeNull();
    // jsdom has no passkeys, so the button would do nothing.
    expect(screen.queryByRole('button', { name: zh.passkeySignIn })).toBeNull();
  });

  it('says before the registration that a lost password is lost', async () => {
    const { show } = await setUp();
    show();
    await screen.findByLabelText(zh.email);
    expect(screen.queryByText(zh.noRecovery)).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: zh.signUp }));
    expect(screen.getByText(zh.noRecovery)).toBeInTheDocument();
  });

  it('uploads the local journey and reports it as synced', async () => {
    const { server, show } = await setUp();
    show();
    await statusIs('signedOut');
    expect(server.requests).not.toContain('push');
    await signInAs('a@example.test');
    await statusIs('synced');
    expect(server.log('account-a@example.test')).toHaveLength(1);
    expect(screen.getByText('a@example.test')).toBeInTheDocument();
  });

  it('shows why a sign-in failed', async () => {
    const { server, show } = await setUp();
    server.accounts.signIn = async () => {
      const { AccountError } = await import('@senkiro/sync-client');
      throw new AccountError('invalid-credentials', 'no');
    };
    show();
    await signInAs('a@example.test');
    expect(await screen.findByText(zh.errors['invalid-credentials'])).toHaveAttribute(
      'role',
      'alert',
    );
  });
});

describe('another account', () => {
  async function switchAccounts() {
    const context = await setUp();
    context.show();
    await signInAs('a@example.test');
    await statusIs('synced');
    await userEvent.click(screen.getByRole('button', { name: zh.signOut }));
    await signInAs('b@example.test');
    await screen.findByRole('alertdialog', { name: zh.switchTitle });
    return context;
  }

  it('asks first, and cancelling changes nothing', async () => {
    const { server, controller, sent } = await switchAccounts();
    const before = { sent: sent(), binding: await readSyncBinding(driver) };
    expect(screen.getByText(zh.switchForever)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: zh.switchCancel }));
    expect(await screen.findByText(zh.switchDeclined)).toBeInTheDocument();

    await act(() => controller.request('write'));
    await act(() => controller.request('visible'));
    expect(sent()).toBe(before.sent);
    expect(server.log('account-b@example.test')).toHaveLength(0);
    expect(await readSyncBinding(driver)).toEqual(before.binding);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('uploads the whole history after the user agreed', async () => {
    const { server } = await switchAccounts();
    await userEvent.click(screen.getByRole('button', { name: zh.switchConfirm }));
    await statusIs('synced');
    expect(server.log('account-b@example.test')).toHaveLength(1);
  });
});

describe('what the sync could not do', () => {
  it('names the records that stay on this device', async () => {
    const { server, show } = await setUp(['one', 'two']);
    server.account = { accountId: 'a', email: 'a@example.test' };
    server.reject = 'PAYLOAD_TOO_LARGE';
    show();
    await statusIs('synced');
    expect(screen.getByText('有 2 条记录没有上传，其他设备上看不到：')).toBeInTheDocument();
    expect(screen.getByText(/行程 × 2 · 记录太大/)).toBeInTheDocument();
  });

  it('says nothing about synthetic self-check rows', async () => {
    const { server, show } = await setUp();
    server.account = { accountId: 'a', email: 'a@example.test' };
    server.reject = 'SYNTHETIC_RECORD';
    show();
    await statusIs('synced');
    expect(document.querySelector('[data-sync-held]')).toBeNull();
  });

  it('shows offline with the time of the next attempt and goes on when the network is back', async () => {
    const { server, controller, show, clock } = await setUp();
    server.account = { accountId: 'a', email: 'a@example.test' };
    server.failure = offline();
    show();
    await statusIs('offline');
    expect(document.querySelector('[data-retry-at]')?.getAttribute('data-retry-at')).toBe(
      String(clock.now + 30_000),
    );
    const requests = server.requests.length;
    await act(() => controller.request('write'));
    expect(server.requests).toHaveLength(requests);
    server.failure = null;
    await act(() => controller.request('online'));
    await statusIs('synced');
  });

  it('waits as long as the server asks', async () => {
    const { server, controller, show, clock } = await setUp();
    server.account = { accountId: 'a', email: 'a@example.test' };
    server.failure = new SyncTransportError('rate-limited', 'slow', { retryAfterMs: 120_000 });
    show();
    await statusIs('failed');
    const requests = server.requests.length;
    await act(() => controller.request('online'));
    await act(() => controller.request('visible'));
    expect(server.requests).toHaveLength(requests);
    clock.now += 120_000;
    server.failure = null;
    await act(() => controller.request('visible'));
    await statusIs('synced');
  });

  it('announces rides of other devices, so that the journey is read again', async () => {
    const { server, controller } = await setUp([]);
    server.account = { accountId: 'a', email: 'a@example.test' };
    await controller.request('open');
    expect(onPulled).not.toHaveBeenCalled();

    const other = await openNodeLocalDb();
    const store = await openJourneyStore(other, { nodeId: await ensureInstallationId(other) });
    await store.confirmRides({
      confirmationKey: 'other',
      travelDate: '2026-12-03',
      legs: [testRide('other')],
    });
    const second = createSyncController({
      transport: server.transport,
      accounts: server.accounts,
      openDb: async () => other,
      releaseDb: () => undefined,
      onPulled: () => undefined,
    });
    await second.request('open');
    await other.close();

    await controller.request('visible');
    expect(onPulled).toHaveBeenCalledTimes(1);
  });
});

describe('deleting the account', () => {
  it('needs a second confirmation and keeps the journey on this device', async () => {
    const { server, show } = await setUp();
    server.account = { accountId: 'a', email: 'a@example.test' };
    show();
    await statusIs('synced');
    await userEvent.click(screen.getByRole('button', { name: zh.deleteAccount }));
    const final = screen.getByRole('button', { name: zh.deleteConfirm });
    expect(final).toBeDisabled();
    expect(screen.getByText(zh.deleteLocal)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(final);
    expect(
      await screen.findByText('账户已注销，服务器删除了 1 条同步记录。本机数据仍在。'),
    ).toBeInTheDocument();
    expect(server.log('a')).toHaveLength(0);
    const [rides] = await driver.execute('SELECT count(*) FROM ride_records');
    expect(rides?.[0]).toBe(1);
  });
});
