/** Choosing another city: a list by region, and no way into one whose tiles are not there. */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRail3dStore } from '../../src/features/rail-3d/rail-3d-store.ts';
import { restoreAtlasSnapshot } from '../../src/features/rail-3d/return-snapshot.ts';
import { WORLD_CORRIDORS } from '../../src/features/rail-3d/world-corridors.ts';
import { CitySwitcher } from '../../src/modules/rail-3d/CitySwitcher.tsx';
import { WorldCockpit } from '../../src/modules/rail-3d/WorldCockpit.tsx';

vi.mock('@senkiro/city-3d-compiler/worker?worker', () => ({ default: class {} }));
const update = vi.hoisted(() => vi.fn());
vi.mock('../../src/app/hooks.ts', () => ({
  useAppSearch: () => ({ region: 'kanto', lang: 'zh-CN' }),
  useUpdateSearch: () => update,
}));

const asked: string[] = [];
beforeEach(() => {
  asked.length = 0;
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    // A site that answers every path with its page has no pack either.
    return url.includes('/kyoto-station-shijo/')
      ? new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } })
      : new Response(null, { status: url.includes('/osaka-namba/') ? 404 : 200 });
  });
});
afterEach(() => vi.unstubAllGlobals());

const city = (id: string) =>
  document.querySelector<HTMLButtonElement>(`[data-world-3d-city="${id}"]`);

describe('CitySwitcher', () => {
  it('lists the region first, all cities on request, and opens the chosen one', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <CitySwitcher current="osaka-umeda-loop" region="kansai" lang="zh-CN" onSelect={onSelect} />,
    );
    await vi.waitFor(() => expect(city('osaka-namba')?.dataset.installed).toBe('false'));
    expect(document.querySelectorAll('[data-world-3d-city]')).toHaveLength(
      WORLD_CORRIDORS.filter((c) => c.region === 'kansai').length,
    );
    expect(city('osaka-umeda-loop')).toBeDisabled();
    expect(city('osaka-umeda-loop')).toHaveAttribute('aria-current');

    await user.click(screen.getByRole('button', { name: '全部城市' }));
    expect(document.querySelectorAll('[data-world-3d-city]')).toHaveLength(WORLD_CORRIDORS.length);
    await vi.waitFor(() => expect(city('sapporo-chuo')).toBeEnabled());
    await user.click(city('sapporo-chuo') as Element);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ corridor: 'sapporo-chuo' }),
    );
    // Two corridors share a pack; it is asked for once.
    expect(asked).toHaveLength(new Set(WORLD_CORRIDORS.map((c) => c.cityId)).size);
  });

  it('says that a pack is missing and does not open it', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<CitySwitcher current={null} region="kansai" lang="zh-CN" onSelect={onSelect} />);
    for (const id of ['osaka-namba', 'kyoto-station-shijo', 'kyoto-hankyu-karasuma']) {
      await vi.waitFor(() => expect(city(id)?.dataset.installed).toBe('false'));
      const row = city(id) as HTMLElement;
      expect(within(row).getByText(/缺少这座城市的 3D 数据包/)).toBeInTheDocument();
      expect(row).toBeDisabled();
      await user.click(row);
    }
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('travelling from the panel of an unknown corridor', () => {
  const panel = () =>
    render(
      <WorldCockpit
        corridor="nowhere"
        lang="zh-CN"
        theme="dark"
        stepFree={false}
        onCameraChange={vi.fn()}
        onExitToAtlas={vi.fn()}
        onEnterShinjukuStation={vi.fn()}
        onOpenShinjukuFallback={vi.fn()}
      />,
    );
  /** The pack is asked for once more on a click; this answer is given by hand. */
  const choose = async () => {
    await vi.waitFor(() => expect(city('yokohama-minatomirai')).toBeEnabled());
    let answer = () => {};
    vi.stubGlobal(
      'fetch',
      () =>
        new Promise<Response>((resolve) => {
          answer = () => resolve(new Response(null));
        }),
    );
    await userEvent.setup().click(city('yokohama-minatomirai') as Element);
    return async () => {
      answer();
      await new Promise((done) => setTimeout(done));
    };
  };

  beforeEach(() => update.mockClear());

  it('opens the city once its pack has answered', async () => {
    panel();
    const answer = await choose();
    expect(update).not.toHaveBeenCalled();
    await answer();
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ corridor: 'yokohama-minatomirai' }),
    );
  });

  it('stays out when the person has left in the meantime', async () => {
    const { unmount } = panel();
    const answer = await choose();
    unmount();
    await answer();
    expect(update).not.toHaveBeenCalled();
  });
});

describe('leaving a corridor that was opened from a link', () => {
  it.each([
    ['osaka-namba', { region: 'kansai', station: undefined }],
    ['yokohama-minatomirai', { region: 'kanto', station: undefined }],
    ['tokyo-core-sandbox', { region: 'kanto', station: expect.stringContaining('okubo') }],
  ])('%s goes back to the map it is on', (corridor, expected) => {
    useRail3dStore.getState().reset();
    const update = vi.fn();
    restoreAtlasSnapshot(update, { corridor });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ ...expected, corridor: undefined }),
      expect.anything(),
    );
  });

  it('stays on the present map for a city that is on neither', () => {
    useRail3dStore.getState().reset();
    const update = vi.fn();
    restoreAtlasSnapshot(update, { corridor: 'sapporo-chuo' });
    expect(update.mock.calls[0]?.[0]).not.toHaveProperty('region');
  });
});
