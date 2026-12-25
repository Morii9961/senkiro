import { APP_HUBS, type Locale, type StationHubDataset } from '@senkiro/contracts';
import * as published from '@senkiro/data-stations';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { StationExplorer, t } from '../src/index.ts';

const parameters = new URLSearchParams(location.search);
const datasets = new Map(
  APP_HUBS.map((hub): [string, StationHubDataset] => [
    hub,
    (published as Record<string, unknown>)[`${hub}HubDataset`] as StationHubDataset,
  ]),
);
const hub = parameters.get('hub') ?? location.pathname.split('/').find(Boolean) ?? 'kyoto';
const dataset = datasets.get(hub) ?? published.kyotoHubDataset;
const requestedLocale = parameters.get('locale');
const locale: Locale =
  requestedLocale === 'ja' || requestedLocale === 'en' ? requestedLocale : 'zh-CN';
const theme = parameters.get('theme') === 'dark' ? 'dark' : 'light';
const requestedWidth = Number(parameters.get('width') ?? 1200);
const width = requestedWidth > 0 && Number.isFinite(requestedWidth) ? requestedWidth : 1200;
const view = parameters.get('view') === '2d' ? '2d' : '3d';

const host = document.querySelector<HTMLElement>('#preview');
if (!host) {
  throw new Error('Station preview root is missing');
}
host.style.width = `${width}px`;
document.body.dataset.theme = theme;
document.documentElement.style.colorScheme = theme;

type SceneFrame = Readonly<{ drawCalls: number; triangles: number }>;
let frame: SceneFrame | null = null;
const rectangle = (element: Element) => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};
const labels = () => [...host.querySelectorAll('[data-station-label]')];
const canvas = () => host.querySelector('[data-station-viewport] canvas');
const preview = {
  ready: new Promise<void>((resolve) => {
    function check() {
      const root = host.querySelector('[data-station-explorer]');
      if (root?.getAttribute('data-view') === view && (view === '2d' || (frame && canvas()))) {
        resolve();
      } else {
        requestAnimationFrame(check);
      }
    }
    requestAnimationFrame(check);
  }),
  setModelOnly(modelOnly: boolean) {
    const viewport = host.querySelector('[data-station-viewport]');
    const labelLayer = viewport?.querySelector('[data-station-labels]');
    const overlays = [...(viewport?.parentElement?.children ?? []), labelLayer];
    for (const overlay of overlays) {
      if (overlay instanceof HTMLElement && overlay !== viewport) {
        overlay.style.visibility = modelOnly ? 'hidden' : '';
      }
    }
  },
  // Those that get a label: one with no place of its own is named by a chip on its host's label.
  stationIds: dataset.stations.flatMap(({ id }) =>
    dataset.places.some(({ stationId }) => stationId === id) ? [id] : [],
  ),
  labelRectangles() {
    return labels().map((label) => ({
      ...rectangle(label),
      id: label.getAttribute('data-station-label'),
    }));
  },
  canvasRectangle() {
    const element = canvas();
    return element ? rectangle(element) : null;
  },
  stats(): SceneFrame | null {
    return frame;
  },
};
Object.assign(window, { __stationPreview: preview });

function Preview() {
  const [level, setLevel] = useState(parameters.get('level'));
  const [selectedId, setSelectedId] = useState(parameters.get('selected'));
  useEffect(() => {
    if (view === '2d') {
      const label = t(locale, 'view2d');
      const button = [...document.querySelectorAll('button')].find(
        (item) => item.textContent?.trim() === label,
      );
      button?.click();
    }
  }, []);
  return (
    <StationExplorer
      dataset={dataset}
      theme={theme}
      locale={locale}
      level={level}
      onLevelChange={setLevel}
      selectedId={selectedId}
      onSelect={setSelectedId}
      onSceneFrame={(stats) => {
        frame = stats;
      }}
    />
  );
}

createRoot(host).render(<Preview />);
