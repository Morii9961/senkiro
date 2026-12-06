import '@senkiro/ui-kit/tokens.css';
import '@senkiro/ui-kit/base.css';
import type { AppTheme, CommemorativeTemplateId, Locale, SkId } from '@senkiro/contracts';
import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  type CollectAddOnChoice,
  type CollectBaseChoice,
  TicketMuseum,
  type TicketMuseumView,
} from '../../../src/features/tickets-museum/index.ts';
import {
  createFixtureFaceStore,
  createFixtureTicketAccess,
  FIXTURE_QUERY,
  fixtureStationLabel,
  resolveFixtureCityZoneEvidence,
  resolveFixtureFaceContext,
} from '../fixture-access.ts';

function readInitialParams() {
  const params = new URLSearchParams(window.location.search);
  const theme = params.get('theme') === 'dark' ? 'dark' : 'light';
  const rawLang = params.get('lang');
  const lang: Locale = rawLang === 'ja' || rawLang === 'en' ? rawLang : 'zh-CN';
  const rawView = params.get('view');
  const view: TicketMuseumView =
    rawView === 'collect' || rawView === 'detail' || rawView === 'poster' ? rawView : 'album';
  const ticket = params.get('ticket');
  const rawTemplate = params.get('template');
  const template: CommemorativeTemplateId | undefined =
    rawTemplate === 'jnr-seiji' ||
    rawTemplate === 'showa-b-ticket' ||
    rawTemplate === 'kansai-maroon'
      ? rawTemplate
      : undefined;
  const empty = params.get('empty') === '1';
  const faces = params.get('faces') !== '0';
  const rawBase = params.get('base');
  const base: CollectBaseChoice | undefined =
    rawBase === 'legacy' || rawBase === 'jr-fare' || rawBase === 'private-fare'
      ? rawBase
      : undefined;
  const rawAddon = params.get('addon');
  const addon: CollectAddOnChoice | undefined =
    rawAddon === 'none' ||
    rawAddon === 'jr-ltd-exp-unreserved' ||
    rawAddon === 'jr-ltd-exp-reserved'
      ? rawAddon
      : undefined;
  return { theme, lang, view, ticket, template, empty, faces, base, addon } as const;
}

const FIXTURE_DISCLOSURE: Readonly<Record<Locale, string>> = {
  'zh-CN':
    '测试预览入口 · 以下乘车记录、556.4 km 区域名证据与票种内存存储为 P3.5-W1-S4 测试夹具数据（站名采用真实关西站名，非持久化生产库）',
  ja: 'テスト用プレビュー入口 · 以下の乗車記録・556.4 km 区域判定証拠・券種メモリストアは P3.5-W1-S4 テストフィクスチャです（実在の関西駅名を使用・永続DB未接続）',
  en: 'TEST PREVIEW HARNESS · Rides, 556.4 km zone evidence & in-memory face store below are P3.5-W1-S4 test fixture data using verified Kansai station names (not production SQLite).',
};

function PreviewApp() {
  const initial = useMemo(() => readInitialParams(), []);
  const [lang, setLang] = useState<Locale>(initial.lang);
  const [theme, setTheme] = useState<AppTheme>(initial.theme);
  const access = useMemo(
    () => createFixtureTicketAccess({ empty: initial.empty }),
    [initial.empty],
  );
  const faceStore = useMemo(
    () => (initial.faces ? createFixtureFaceStore({ empty: initial.empty }) : undefined),
    [initial.faces, initial.empty],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = lang;
  }, [theme, lang]);

  const activeBg = theme === 'dark' ? 'var(--sk-color-text)' : 'var(--sk-color-sign)';
  const activeFg = theme === 'dark' ? 'var(--sk-color-text-inverse)' : 'var(--sk-color-sign-text)';

  return (
    <main
      style={{
        maxWidth: '1160px',
        marginInline: 'auto',
        padding: '16px',
        minHeight: '100vh',
        background: 'var(--sk-color-canvas)',
        color: 'var(--sk-color-text)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          justifyContent: 'flex-end',
          marginBottom: '12px',
        }}
      >
        {(['zh-CN', 'ja', 'en'] as const).map((code) => (
          <button
            key={code}
            type="button"
            data-preview-lang={code}
            aria-pressed={lang === code}
            onClick={() => setLang(code)}
            style={{
              minHeight: '34px',
              padding: '0 10px',
              borderRadius: '4px',
              border: `1px solid ${lang === code ? activeBg : 'var(--sk-color-hairline-strong)'}`,
              background: lang === code ? activeBg : 'var(--sk-color-surface-raised)',
              color: lang === code ? activeFg : 'var(--sk-color-text)',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {code}
          </button>
        ))}
        {(['light', 'dark'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            data-preview-theme={mode}
            aria-pressed={theme === mode}
            onClick={() => setTheme(mode)}
            style={{
              minHeight: '34px',
              padding: '0 10px',
              borderRadius: '4px',
              border: `1px solid ${theme === mode ? activeBg : 'var(--sk-color-hairline-strong)'}`,
              background: theme === mode ? activeBg : 'var(--sk-color-surface-raised)',
              color: theme === mode ? activeFg : 'var(--sk-color-text)',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {mode}
          </button>
        ))}
      </div>

      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang={lang}
        theme={theme}
        fixtureNotice={FIXTURE_DISCLOSURE[lang]}
        initialView={initial.view}
        resolveCityZoneEvidence={resolveFixtureCityZoneEvidence}
        resolveFaceContext={resolveFixtureFaceContext}
        stationLabel={(id) => fixtureStationLabel(id, lang)}
        {...(faceStore ? { faceStore } : {})}
        {...(initial.base ? { initialCollectBase: initial.base } : {})}
        {...(initial.addon ? { initialCollectAddOn: initial.addon } : {})}
        {...(initial.ticket ? { initialTicketId: initial.ticket as SkId<'ticket'> } : {})}
        {...(initial.template ? { initialTemplateId: initial.template } : {})}
      />
    </main>
  );
}

const rootElement = document.getElementById('root');
if (rootElement !== null) {
  createRoot(rootElement).render(
    <StrictMode>
      <PreviewApp />
    </StrictMode>,
  );
}
