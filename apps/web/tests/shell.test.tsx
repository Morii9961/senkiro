import type { AppModule } from '@senkiro/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { ROUTE_COPY } from '../src/features/route/route-messages.ts';
import { MESSAGES } from '../src/i18n/messages.ts';
import type { LocalDbStatusProbeSlotProps, StationExplorerSlotProps } from '../src/slots/slots.tsx';
import { renderApp } from './render-app.tsx';

const zh = MESSAGES['zh-CN'];
const ja = MESSAGES.ja;
const en = MESSAGES.en;

// Test-only slot components (module level so React keeps their identity stable).
const seenExplorerProps: StationExplorerSlotProps[] = [];

function FakeExplorer(props: StationExplorerSlotProps) {
  seenExplorerProps.push(props);
  return (
    <button type="button" onClick={() => props.onLevelChange('2F')}>
      fake explorer {props.hub} {props.level ?? 'none'}
    </button>
  );
}

function Probe({ lang }: LocalDbStatusProbeSlotProps) {
  return <p>probe {lang}</p>;
}

function Broken(): never {
  throw new Error('boom');
}

/** P3.5-W2: Atlas keeps its map drawer; Route, Journey and Profile are full pages. */
function findModule(module: AppModule) {
  const name = zh.modules[module].title;
  return module === 'atlas'
    ? screen.findByRole('dialog', { name })
    : screen.findByRole('main', { name });
}

let consoleError: MockInstance<typeof console.error>;

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error');
});

afterEach(() => {
  // React, Radix and the router report problems through console.error; none are allowed.
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

describe('default shell', () => {
  it('renders the zh-CN dark Atlas home with a full-screen map and no open panel', async () => {
    const { searchStr } = await renderApp('/');
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('region', { name: zh.shell.dockLabel })).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: `${zh.shell.mapLabel} · 京阪神核心圈` }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /SENKIRO Atlas/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('complementary', { name: zh.hubs.sectionTitle })).toBeInTheDocument();
    expect(searchStr()).toBe('');
    expect(document.querySelector('[data-map-mount="maplibre"]')).not.toBeNull();
    expect(document.querySelector('[data-map-mount] path, [data-map-mount] line')).toBeNull();
  });
});

describe('trilingual switching (zh-CN / ja / en)', () => {
  it('switches language from the dock and mirrors it to <html lang> and the URL', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/');
    await user.click(screen.getByRole('button', { name: zh.shell.preferences }));
    await user.click(screen.getByRole('radio', { name: '日本語' }));
    await waitFor(() => expect(document.documentElement.lang).toBe('ja'));
    expect(searchStr()).toBe('?lang=ja');
    expect(screen.getByRole('region', { name: ja.shell.dockLabel })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: ja.regions.kansai.name })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'ハブのプレビューを開く：梅田' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'English' }));
    await waitFor(() => expect(document.documentElement.lang).toBe('en'));
    expect(searchStr()).toBe('?lang=en');
    expect(screen.getByRole('button', { name: 'Open hub preview: Umeda' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: '简体中文' }));
    await waitFor(() => expect(document.documentElement.lang).toBe('zh-CN'));
    expect(searchStr()).toBe('');
  });

  it('shows localised honesty copy in each language', async () => {
    for (const [lang, messages] of [
      ['zh-CN', zh],
      ['ja', ja],
      ['en', en],
    ] as const) {
      const { unmount } = await renderApp(lang === 'zh-CN' ? '/?module=atlas' : `/?lang=${lang}`);
      await userEvent.setup().click(screen.getByRole('link', { name: /SENKIRO Atlas/ }));
      const dialog = await screen.findByRole('dialog', { name: 'SENKIRO Atlas' });
      expect(dialog).toHaveTextContent(messages.honesty.title);
      // Phase 3.5: the drawer foot is a product-level provenance line, not a phase note.
      expect(screen.getByText(messages.shell.phaseNotice)).toBeInTheDocument();
      expect(
        within(dialog).getByRole('note', { name: new RegExp(messages.atlas.lines) }),
      ).toBeInTheDocument();
      unmount();
    }
  });
});

describe('theme switching', () => {
  it('toggles light / dark and keeps it in the URL', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/');
    await user.click(screen.getByRole('button', { name: zh.shell.preferences }));
    await user.click(screen.getByRole('radio', { name: zh.themes.light }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
    expect(searchStr()).toBe('?theme=light');
    expect(document.querySelector('[data-theme="light"][data-module]')).not.toBeNull();
    await user.click(screen.getByRole('radio', { name: zh.themes.dark }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(searchStr()).toBe('');
  });
});

describe('region switching (kansai / kanto)', () => {
  it('switches region and re-centres the map preset', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/');
    await user.click(screen.getByRole('radio', { name: '关东预览区' }));
    await waitFor(() => expect(searchStr()).toBe('?region=kanto'));
    expect(
      screen.getByRole('img', { name: `${zh.shell.mapLabel} · 关东预览区` }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '京阪神核心圈' }));
    await waitFor(() => expect(searchStr()).toBe(''));
  });

  it('switching region drops a hub from the other region', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/?hub=umeda');
    expect(await screen.findByRole('dialog', { name: '梅田' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '关东预览区' }));
    await waitFor(() => expect(searchStr()).toBe('?region=kanto'));
    expect(screen.queryByRole('dialog', { name: '梅田' })).toBeNull();
  });

  it('choosing a hub in the other region switches the region', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/');
    await user.click(screen.getByRole('button', { name: '全部 13 座' }));
    await user.click(screen.getByRole('button', { name: '打开枢纽预览：新宿' }));
    await waitFor(() => expect(searchStr()).toBe('?region=kanto&hub=shinjuku'));
    expect(screen.getByRole('radio', { name: '关东预览区' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

describe('AppSearchParams validation and safe fallback', () => {
  it('renders defaults when every parameter is invalid', async () => {
    const { searchStr } = await renderApp(
      '/?lang=xx&theme=neon&module=nope&region=mars&station=bad&stepFree=maybe',
    );
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('link', { name: /SENKIRO Atlas/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('radio', { name: '京阪神核心圈' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    // The router's own location is canonical (here: empty); every later link builds on it.
    expect(searchStr()).toBe('');
  });

  it('keeps valid fields when others are broken', async () => {
    // `module=tickets` is a Phase 3 link: its fare calculator now lives in Route.
    const { searchStr } = await renderApp('/?lang=en&theme=neon&module=tickets');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(await screen.findByRole('main', { name: 'SENKIRO Route' })).toBeInTheDocument();
    await waitFor(() => expect(searchStr()).toBe('?module=route&lang=en'));
  });

  it('drops a hub that contradicts an explicit region', async () => {
    const { searchStr } = await renderApp('/?region=kanto&hub=umeda');
    expect(searchStr()).toBe('?region=kanto');
    expect(screen.queryByRole('dialog', { name: '梅田' })).toBeNull();
    expect(screen.getByRole('radio', { name: '关东预览区' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('restores the same view from the URL after a refresh', async () => {
    const user = userEvent.setup();
    const first = await renderApp('/');
    await user.click(screen.getByRole('button', { name: zh.shell.preferences }));
    await user.click(screen.getByRole('radio', { name: 'English' }));
    await user.click(screen.getByRole('radio', { name: en.themes.light }));
    await user.click(screen.getByRole('link', { name: /SENKIRO Journey/ }));
    await waitFor(() => expect(first.searchStr()).toContain('module=journey'));
    const href = first.href();
    first.unmount();

    await renderApp(href);
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(await screen.findByRole('main', { name: 'SENKIRO Journey' })).toBeInTheDocument();
  });
});

describe('three first-level modules (P3.5-W2)', () => {
  it('switches between Atlas / Route / Journey via the dock, Profile from preferences', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/');
    const nav = screen.getByRole('navigation', { name: zh.shell.moduleNavLabel });
    expect(within(nav).getAllByRole('link')).toHaveLength(3);
    for (const module of ['journey', 'route', 'atlas'] as const) {
      const title = zh.modules[module].title;
      await user.click(within(nav).getByRole('link', { name: new RegExp(title) }));
      expect(await findModule(module)).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: new RegExp(title) })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(searchStr()).toBe(module === 'atlas' ? '' : `?module=${module}`);
      if (module !== 'atlas') {
        // Route and Journey open in their half pane (P3.5-W4-S1); their page is the full pane.
        await user.click(screen.getByRole('button', { name: zh.shell.paneFull }));
        await screen.findByRole('button', { name: zh.shell.paneHalf });
      }
      // Full pages never mount the resident map behind them.
      expect(document.querySelector('[data-map-mount]') === null).toBe(module !== 'atlas');
    }
    await user.click(screen.getByRole('button', { name: zh.shell.preferences }));
    await user.click(screen.getByRole('link', { name: /SENKIRO Profile/ }));
    expect(await findModule('profile')).toBeInTheDocument();
    expect(searchStr()).toBe('?module=profile');
  });

  it('closes the Atlas drawer and reopens it from the nav', async () => {
    const user = userEvent.setup();
    await renderApp('/');
    await user.click(screen.getByRole('link', { name: /SENKIRO Atlas/ }));
    const dialog = await findModule('atlas');
    await user.click(within(dialog).getByRole('button', { name: '关闭' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('link', { name: /SENKIRO Atlas/ }));
    expect(await findModule('atlas')).toBeInTheDocument();
  });

  it('redirects path aliases such as /route to the module query', async () => {
    const { searchStr, router } = await renderApp('/route');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(searchStr()).toBe('?module=route');
    expect(await findModule('route')).toBeInTheDocument();
  });

  it('supports arrow-key navigation between module links', async () => {
    const user = userEvent.setup();
    await renderApp('/');
    screen.getByRole('link', { name: /SENKIRO Atlas/ }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('link', { name: /SENKIRO Route/ })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('link', { name: /SENKIRO Journey/ })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('link', { name: /SENKIRO Atlas/ })).toHaveFocus();
  });
});

describe('Route entry', () => {
  it('opens the Route panel from the dock search entry and focuses the origin picker', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/');
    await user.click(screen.getByRole('button', { name: zh.search.entryLabel }));
    const dialog = await findModule('route');
    const from = await within(dialog).findByRole(
      'combobox',
      { name: zh.search.from },
      { timeout: 10_000 },
    );
    await waitFor(() => expect(from).toHaveFocus());
    expect(new URLSearchParams(searchStr()).get('module')).toBe('route');
    // Without a connected route service the panel says so instead of inventing routes.
    await waitFor(() => expect(dialog).toHaveTextContent(ROUTE_COPY['zh-CN'].state.engineMissing));
  });

  it('shows a Phase 1 free-text link in the dock without treating it as a place', async () => {
    await renderApp(`/?module=route&from=${encodeURIComponent('梅田')}`);
    expect(screen.getByRole('region', { name: zh.shell.dockLabel })).toHaveTextContent('梅田');
  });
});

describe('hub preview and slots', () => {
  it('treats Kyoto like the other hubs: waits for the station-3d slot, no placeholder', async () => {
    await renderApp('/?hub=kyoto');
    const dialog = await screen.findByRole('dialog', { name: '京都' });
    expect(dialog).toHaveTextContent('@senkiro/station-3d');
    expect(dialog).not.toHaveTextContent(zh.hubs.phase1Body);
  });

  it('shows Umeda as waiting for the station-3d slot, and closing clears the hub', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/?hub=umeda&level=B1F');
    const dialog = await screen.findByRole('dialog', { name: '梅田' });
    expect(dialog).toHaveTextContent('@senkiro/station-3d');
    await user.click(within(dialog).getByRole('button', { name: '关闭' }));
    await waitFor(() => expect(searchStr()).toBe(''));
  });

  it('mounts a provided StationExplorer slot with URL-driven props', async () => {
    const user = userEvent.setup();
    seenExplorerProps.length = 0;
    const { searchStr } = await renderApp('/?hub=shinjuku&lang=en&stepFree=1', {
      stationExplorer: FakeExplorer,
    });
    const seen = seenExplorerProps;
    const button = await screen.findByRole('button', { name: 'fake explorer shinjuku none' });
    expect(seen.at(-1)).toMatchObject({ hub: 'shinjuku', lang: 'en', stepFree: true });
    await user.click(button);
    await waitFor(() => expect(searchStr()).toContain('level=2F'));
  });

  it('passes hubFrom / hubTo to the explorer and closes back to the itinerary (spec §7.2)', async () => {
    const user = userEvent.setup();
    seenExplorerProps.length = 0;
    const plan = 'itin-0a1b2c3d4e5f6071';
    const { searchStr } = await renderApp(
      `/?module=route&hub=kyoto&hubFrom=sk:place:kyoto:jr-west-platform-4-5&hubTo=sk:place:kyoto:subway-platform&stepFree=true&plan=${plan}`,
      { stationExplorer: FakeExplorer },
    );
    const dialog = await screen.findByRole('dialog', { name: '京都' });
    expect(seenExplorerProps.at(-1)).toMatchObject({
      hub: 'kyoto',
      stepFree: true,
      routeFromId: 'sk:place:kyoto:jr-west-platform-4-5',
      routeToId: 'sk:place:kyoto:subway-platform',
    });
    await user.click(within(dialog).getByRole('button', { name: '关闭' }));
    await waitFor(() => expect(new URLSearchParams(searchStr()).get('hub')).toBeNull());
    const params = new URLSearchParams(searchStr());
    expect(params.get('hubFrom')).toBeNull();
    expect(params.get('hubTo')).toBeNull();
    expect(params.get('module')).toBe('route');
    expect(params.get('plan')).toBe(plan);
  });

  it('mounts the slot for Kyoto now that its in-station data is published', async () => {
    const explorer = vi.fn((props: { hub: string }) => <p>explorer for {props.hub}</p>);
    await renderApp('/?hub=kyoto', { stationExplorer: explorer });
    const dialog = await screen.findByRole('dialog', { name: '京都' });
    expect(explorer).toHaveBeenCalled();
    expect(dialog).toHaveTextContent('explorer for kyoto');
  });

  it('shows the local-db probe placeholder, then the provided probe', async () => {
    const first = await renderApp('/?module=profile');
    expect(await findModule('profile')).toHaveTextContent('@senkiro/local-db');
    first.unmount();
    await renderApp('/?module=profile&lang=ja', { localDbStatusProbe: Probe });
    expect(await screen.findByText('probe ja')).toBeInTheDocument();
  });

  it('contains a failing slot without breaking the shell', async () => {
    consoleError.mockImplementation(() => undefined);
    await renderApp('/?hub=umeda', { stationExplorer: Broken });
    const dialog = await screen.findByRole('dialog', { name: '梅田' });
    expect(dialog).toHaveTextContent(zh.hubs.slotError);
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    consoleError.mockClear();
  });
});

describe('desktop and narrow layouts', () => {
  it.each([
    ['desktop', 1440, 900],
    ['narrow', 375, 812],
  ])('renders every module at %s size without errors', async (_label, width, height) => {
    Object.assign(window, { innerWidth: width, innerHeight: height });
    window.dispatchEvent(new Event('resize'));
    const user = userEvent.setup();
    await renderApp('/?hub=umeda');
    for (const module of ['atlas', 'route', 'journey'] as const) {
      await user.click(screen.getByRole('link', { name: new RegExp(zh.modules[module].title) }));
      expect(await findModule(module)).toBeVisible();
    }
    expect(screen.getByRole('dialog', { name: '梅田' })).toBeInTheDocument();
  });
});
