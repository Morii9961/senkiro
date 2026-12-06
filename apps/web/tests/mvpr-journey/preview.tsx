import '@senkiro/ui-kit/tokens.css';
import '@senkiro/ui-kit/base.css';
import { isLocale, type Locale } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { createRoot } from 'react-dom/client';
import {
  JourneyWorkspace,
  type JourneyWriteCallbacks,
} from '../../src/features/journey/JourneyWorkspace.tsx';
import {
  createTestQuery,
  MemoryJourneyStoreFixture,
} from '../journey-vehicles/journey-test-harness.ts';
import {
  airport,
  airportLine,
  fixtureDate,
  fixtureDependencies,
  fixtureVehicles,
  hineno,
  loopDestination,
  loopLine,
  loopOrigin,
} from './fixtures.ts';

const params = new URLSearchParams(location.search);
const requestedLanguage = params.get('lang');
const lang: Locale = isLocale(requestedLanguage) ? requestedLanguage : 'zh-CN';
document.documentElement.lang = lang;
document.documentElement.dataset.theme = params.get('theme') === 'dark' ? 'dark' : 'light';
const label = document.getElementById('fixture-context');
const root = document.getElementById('root');
if (!label || !root) {
  throw new Error('Missing Journey fixture mount');
}
label.textContent = {
  'zh-CN': '同波验收样例 · 数据仅用于复验',
  ja: '結合確認用サンプル',
  en: 'Integration fixture · sample data',
}[lang];
const isLoop = params.get('scenario') === 'loop';
const isPrefilled = params.get('scenario') === 'airport';
const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
const callbacks: JourneyWriteCallbacks = {
  confirmRides: async () => ({
    ok: false,
    code: 'STORAGE_FAILURE',
    message: 'Injected capture-only failure',
  }),
  editRide: store.editRide,
  undoRide: store.undoRide,
  deleteRide: store.deleteRide,
};
const snapshot = await store.readJourney(createTestQuery());
if (!snapshot.ok) {
  throw new Error(snapshot.message);
}
const initialEndpoints = isLoop
  ? { originStationId: loopOrigin, destinationStationId: loopDestination }
  : isPrefilled
    ? { originStationId: airport, destinationStationId: hineno }
    : undefined;
createRoot(root).render(
  <JourneyWorkspace
    snapshot={snapshot.value}
    trackGraph={kansaiTrackGraph}
    vehicles={fixtureVehicles}
    lang={lang}
    callbacks={callbacks}
    onRefresh={() => {}}
    initialComposerOpen
    initialDate={fixtureDate}
    initialLineId={isLoop ? loopLine : airportLine}
    {...(initialEndpoints ? { initialEndpoints } : {})}
    rideEntryDependencies={{ ...fixtureDependencies, supportsMixedDates: true }}
  />,
);
