// @vitest-environment jsdom
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { StationExplorer } from '../src/index.ts';
import { fixtureHub, pl } from './fixtures.ts';
import { render } from './render.tsx';

describe('StationExplorer fullscreen default & platform 3D return button', () => {
  it('opens directly in fullscreen while preserving all-floors view and exposes return-to-platform-3D button', () => {
    const dataset = fixtureHub();
    const onEnterPlatform3d = vi.fn();
    const onFullscreenChange = vi.fn();
    const platformId = pl('a-plat');

    const view = render(
      <StationExplorer
        dataset={dataset}
        locale="zh-CN"
        selectedId={platformId}
        level={null}
        defaultFullscreen
        onFullscreenChange={onFullscreenChange}
        onEnterPlatform3d={onEnterPlatform3d}
        platform3dDefaultPlaceId={platformId}
      />,
    );

    const dialog = view.container.querySelector('dialog');
    expect(dialog?.hasAttribute('open')).toBe(true);
    expect(onFullscreenChange).toHaveBeenLastCalledWith(true);

    const explorer = view.container.querySelector('[data-station-explorer]');
    expect(explorer?.getAttribute('data-active-level')).toBe('');

    const headerBtn = view.container.querySelector(
      `[data-station-enter-world="${platformId}"]`,
    ) as HTMLButtonElement | null;
    expect(headerBtn).not.toBeNull();
    expect(headerBtn?.textContent).toBe('进入该站台 3D 实景');

    const detailsBtn = view.container.querySelector(
      `[data-station-details-enter-3d="${platformId}"]`,
    ) as HTMLButtonElement | null;
    expect(detailsBtn).not.toBeNull();
    expect(detailsBtn?.textContent).toBe('进入该站台 3D 实景');

    act(() => headerBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onEnterPlatform3d).toHaveBeenCalledWith(platformId);
    expect(dialog?.hasAttribute('open')).toBe(false);

    view.unmount();
  });

  it('offers the host a place for its close button, last in the header, only in fullscreen', () => {
    const view = render(<StationExplorer dataset={fixtureHub()} locale="zh-CN" />);
    const host = () => view.container.querySelector('[data-station-host-close]');
    expect(host()).toBeNull();
    act(() =>
      view.container.querySelector<HTMLButtonElement>('[data-station-enter-fullscreen]')?.click(),
    );
    expect(host()?.closest('dialog[open]')).not.toBeNull();
    expect(host()?.parentElement?.lastElementChild).toBe(host());
    act(() =>
      view.container.querySelector<HTMLButtonElement>('[data-station-exit-fullscreen]')?.click(),
    );
    expect(host()).toBeNull();
    view.unmount();
  });
});
