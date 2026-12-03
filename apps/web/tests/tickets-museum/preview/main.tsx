import '@senkiro/ui-kit/tokens.css';
import '@senkiro/ui-kit/base.css';
import type { AppTheme, CommemorativeTemplateId, Locale, SkId } from '@senkiro/contracts';
import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TicketMuseum, type TicketMuseumView } from '../../../src/features/tickets-museum/index.ts';
import { createFixtureTicketAccess, FIXTURE_QUERY } from '../fixture-access.ts';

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
  return { theme, lang, view, ticket, template, empty } as const;
}

const FIXTURE_DISCLOSURE: Readonly<Record<Locale, string>> = {
  'zh-CN':
    '测试预览入口 · 以下乘车记录与统计数值为 P3-S2 测试夹具数据（站名采用真实关西站名，非持久化生产库）',
  ja: 'テスト用プレビュー入口 · 以下の乗車記録・統計値は P3-S2 テストフィクスチャです（実在の関西駅名を使用・永続DB未接続）',
  en: 'TEST PREVIEW HARNESS · Rides & snapshot stats below are P3-S2 test fixture data using verified Kansai station names (not production SQLite).',
};

function PreviewApp() {
  const initial = useMemo(() => readInitialParams(), []);
  const [lang, setLang] = useState<Locale>(initial.lang);
  const [theme, setTheme] = useState<AppTheme>(initial.theme);
  const access = useMemo(
    () => createFixtureTicketAccess({ empty: initial.empty }),
    [initial.empty],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = lang;
  }, [theme, lang]);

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
              border: '1px solid var(--sk-color-hairline-strong)',
              background: lang === code ? 'var(--sk-color-sign)' : 'var(--sk-color-surface-raised)',
              color: lang === code ? 'var(--sk-color-sign-text)' : 'var(--sk-color-text)',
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
              border: '1px solid var(--sk-color-hairline-strong)',
              background:
                theme === mode ? 'var(--sk-color-sign)' : 'var(--sk-color-surface-raised)',
              color: theme === mode ? 'var(--sk-color-sign-text)' : 'var(--sk-color-text)',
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
