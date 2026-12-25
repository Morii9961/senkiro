/**
 * Shell-side half of the Atlas map: decides whether the MapLibre engine may start and
 * turns map picks into URL updates. The engine itself (`maplibre-gl`, its CSS and
 * `pmtiles`) is the lazy `AtlasMapView` chunk, loaded only when an `atlasDataSource` slot
 * is connected and the browser has WebGL. Otherwise nothing is mounted and the Phase 0
 * graticule stays, with an honest status line (see `MapCanvas`).
 */
import { type AppRegion, HUB_REGION } from '@senkiro/contracts';
import { lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import { hubOpening } from '../../data/hubs.ts';
import { SlotBoundary, useShellSlots } from '../../slots/slots.tsx';
import { useShellUi } from '../../state/ui-store.ts';
import { AtlasCandidateList } from './AtlasCandidateList.tsx';
import type { AtlasPick } from './atlas-pick.ts';
import { pickToSearchPatch } from './atlas-route-candidate.ts';
import { type AtlasCamera, useAtlasUi } from './atlas-store.ts';
import type { AtlasCoverage } from './atlas-style.ts';
import { useAtlasBundle } from './use-atlas-bundle.ts';

const AtlasMapView = lazy(() => import('./AtlasMapView.tsx'));
const PassMapPanel = lazy(() => import('../passes/PassMapPanel.tsx'));

/** WebGL probe that never logs: jsdom and locked-down browsers simply report `false`. */
export function hasWebGL(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  if (
    typeof WebGL2RenderingContext === 'undefined' &&
    typeof WebGLRenderingContext === 'undefined'
  ) {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    // Release the detached probe before the renderer creates its own context.
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

export function AtlasMapLayer({ region }: { region: AppRegion }) {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const setPanelOpen = useShellUi((state) => state.setPanelOpen);
  const { atlasDataSource: provider } = useShellSlots();
  const state = useAtlasBundle(region);
  const hidden = useAtlasUi((ui) => ui.hiddenOperators[region]);
  const setMapStatus = useAtlasUi((ui) => ui.setMapStatus);
  const pendingChoice = useAtlasUi((ui) => ui.pendingChoice);
  const setPendingChoice = useAtlasUi((ui) => ui.setPendingChoice);
  const setParentComplexId = useAtlasUi((ui) => ui.setParentComplexId);
  const setCamera = useAtlasUi((ui) => ui.setCamera);
  const initialCamera = useMemo(() => useAtlasUi.getState().cameras[region], [region]);
  const onCameraChange = useCallback(
    (camera: AtlasCamera) => setCamera(region, camera),
    [region, setCamera],
  );
  const webgl = useMemo(() => provider !== undefined && hasWebGL(), [provider]);

  const showsPass = search.view === 'pass-map';
  const [coverage, setCoverage] = useState<AtlasCoverage | null>(null);

  const prevRegion = useRef(region);
  useEffect(() => {
    if (prevRegion.current !== region) {
      prevRegion.current = region;
      setPendingChoice(null);
      setParentComplexId(null);
    }
  }, [region, setPendingChoice, setParentComplexId]);

  useEffect(() => {
    if (provider === undefined) {
      setMapStatus('idle');
    } else if (!webgl) {
      setMapStatus('no-webgl');
    }
  }, [provider, webgl, setMapStatus]);

  // The legend and its counts are of use without the engine too.
  const passPanel = showsPass
    ? createPortal(
        <SlotBoundary fallback={null} loading={null}>
          <PassMapPanel onCoverage={setCoverage} />
        </SlotBoundary>,
        document.body,
      )
    : null;
  if (provider === undefined || !webgl) {
    return passPanel;
  }

  const ready = state.status === 'ready' ? state : null;
  const onPick = (pick: AtlasPick) => {
    setPendingChoice(null);
    setParentComplexId(null);
    setPanelOpen(true);
    if (pick.kind === 'complex' && pick.hub !== null) {
      // Spec §5.2.2: a 3D hub badge opens the hub preview and the complex entry together.
      update({
        region: HUB_REGION[pick.hub] ?? region,
        hub: pick.hub,
        ...hubOpening(pick.id),
        complex: pick.id,
        station: undefined,
        line: undefined,
      });
    } else {
      update(pickToSearchPatch(pick));
    }
  };

  return (
    <>
      {passPanel}
      <SlotBoundary
        fallback={null}
        loading={null}
        onError={(error) =>
          setMapStatus('error', error instanceof Error ? error.message : String(error))
        }
      >
        <AtlasMapView
          bundle={ready?.bundle ?? null}
          index={ready?.index ?? null}
          region={region}
          theme={search.theme}
          lang={search.lang}
          hiddenOperatorIds={hidden}
          selection={{
            ...(search.line === undefined ? {} : { lineId: search.line }),
            ...(search.station === undefined ? {} : { stationId: search.station }),
            ...(search.complex === undefined ? {} : { complexId: search.complex }),
          }}
          coverage={showsPass ? coverage : null}
          onStatus={setMapStatus}
          onPick={onPick}
          onChoose={(choice) => setPendingChoice(choice)}
          onClearChoice={() => setPendingChoice(null)}
          initialCamera={initialCamera}
          onCameraChange={onCameraChange}
        />
        {pendingChoice !== null && ready !== null
          ? createPortal(
              <AtlasCandidateList
                choice={pendingChoice}
                index={ready.index}
                lang={search.lang}
                onSelect={onPick}
                onCancel={() => setPendingChoice(null)}
              />,
              document.body,
            )
          : null}
      </SlotBoundary>
    </>
  );
}
