import type { Locale, SourceRecord } from '@senkiro/contracts';
import styles from './vehicles.module.css';
import { VEHICLES_MESSAGES } from './vehicles-messages.ts';

const sourceTitles: Readonly<Record<string, Partial<Record<Locale, string>>>> = {
  'sk:source:senkiro:rolling-stock-procedural': {
    'zh-CN': 'SENKIRO 参数化铁路车辆 3D 与 GLB 模型库',
    ja: 'SENKIRO パラメトリック鉄道車両の 3D・GLB ライブラリ',
  },
  'sk:source:jp:jr-west-223-lineup': {
    'zh-CN': '普通列车（223 系等）：全车型一览',
    en: 'Local trains (including 223 Series) and the full train lineup',
  },
  'sk:source:jp:jr-west-paper-local': {
    'zh-CN': '普通列车纸模型（221 系、223 系、225 系）',
    en: 'Local train paper models (221, 223 and 225 Series)',
  },
  'sk:source:jp:jr-west-225-spec': {
    'zh-CN': '近郊型 225 系电车说明（附件）',
    en: '225 Series suburban electric trains (appendix)',
  },
  'sk:source:jp:jr-west-225-deploy': {
    'zh-CN': '新造在来线车辆投入运营（225 系）',
    en: 'Deployment of new conventional-line trains (225 Series)',
  },
  'sk:source:jp:jr-west-data-2025': {
    'zh-CN': 'JR 西日本 2025 年数据：车辆',
    en: 'JR West in figures 2025: Rolling stock',
  },
  'sk:source:jp:jr-west-haruka-281': {
    'zh-CN': 'Haruka 特急列车车辆指南',
    en: 'Haruka Limited Express vehicle guide',
  },
  'sk:source:jp:jr-west-haruka-271-press': {
    'zh-CN': 'Haruka 特急引入新车（与 281 系连挂运行）',
    en: 'New trains for the Haruka Limited Express (coupled with 281 Series)',
  },
  'sk:source:jp:keihan-8000-official': {
    'zh-CN': '京阪 8000 系车辆简介（Elegant Saloon）',
    en: 'Keihan 8000 Series vehicle guide (Elegant Saloon)',
  },
  'sk:source:jp:kintetsu-80000-hinotori': {
    'zh-CN': '新型名阪特急「火鸟」（80000 系）车辆规格',
    en: 'New Nagoya–Osaka Hinotori Limited Express (80000 Series) specifications',
  },
  'sk:source:jp:jr-central-n700s': {
    'zh-CN': 'N700S（车辆简介、编组与主要规格）',
    en: 'N700S (vehicle guide, train formation and main specifications)',
  },
  'sk:source:jp:jr-east-e235': {
    'zh-CN': 'JR 东日本车辆图鉴：E235 系',
    en: 'JR East vehicle guide: E235 Series',
  },
  'sk:source:jp:jr-east-e235-1000-press': {
    'zh-CN': '关于横须贺、总武快速线 E235 系投入运营',
    en: 'E235 Series enters service on the Yokosuka and Sobu Rapid lines',
  },
  'sk:source:jp:jr-east-e233-0-media': {
    'zh-CN': '中央线 E233 系 0 番台 10 辆编成摄影会（E233 系 0 番台简介）',
    en: 'Chuo Line E233-0 10-car photo event (about the E233-0)',
  },
  'sk:source:jp:jr-east-kozu-center': {
    'zh-CN': '东海道线的车辆基地「JR 东日本国府津车辆中心」',
    en: 'Kozu Vehicle Center, the depot of the Tokaido Line',
  },
  'sk:source:jp:jr-east-e259-nex': {
    'zh-CN': '列车目录：E259 系成田特快、潮骚号',
    en: 'Train catalog: E259 Series Narita Express and Shiosai',
  },
  'sk:source:jp:jr-east-e259-press': {
    'zh-CN': '新成田特快 E259 系自 2009 年 10 月 1 日投入运营',
    ja: '新型成田エクスプレス E259系、2009年10月1日運転開始',
  },
  'sk:source:jp:tokyo-metro-1000': {
    'zh-CN': '东京地铁银座线 1000 系车辆简介',
    en: 'Tokyo Metro Ginza Line 1000 Series vehicle guide',
  },
  'sk:source:jp:tokyo-metro-17000': {
    'zh-CN': '东京地铁有乐町线、副都心线 17000 系车辆简介',
    en: 'Tokyo Metro Yurakucho and Fukutoshin lines 17000 Series vehicle guide',
  },
  'sk:source:jp:jr-west-323': {
    'zh-CN': '完成 323 系车辆投放',
    en: 'Completion of 323 Series deployment',
  },
  'sk:source:jp:jr-west-221-ref': {
    'zh-CN': '新造在来线车辆投入运营及普通列车外观参考',
    en: 'New conventional-line trains and local train exterior references',
  },
  'sk:source:jp:jr-west-321-ref': {
    'zh-CN': '适用的通勤及近郊列车车型',
    en: 'Commuter and suburban train series covered',
  },
  'sk:source:jp:osaka-metro-30000-ref': {
    'zh-CN': '中百舌鸟车辆段摄影活动（30000 系）',
    en: 'Nakamozu depot train photography event (30000 Series)',
  },
  'sk:source:jp:osaka-metro-32-ref': {
    'zh-CN': '谷町线车辆与大日车辆段',
    en: 'Tanimachi Line trains and Dainichi depot',
  },
  'sk:source:jp:osaka-metro-23-ref': {
    'zh-CN': '车内安防摄像头及适用车辆（23 系）',
    en: 'Onboard security cameras and the trains covered (23 Series)',
  },
  'sk:source:jp:hankyu-9300-ref': {
    'zh-CN': '车辆图鉴：9300 系',
    en: 'Vehicle guide: 9300 Series',
  },
  'sk:source:jp:hankyu-1000-ref': {
    'zh-CN': '车辆图鉴：1000 系',
    en: 'Vehicle guide: 1000 Series',
  },
  'sk:source:jp:hanshin-5700-ref': {
    'zh-CN': '车辆简介：普通列车 5700 系',
    en: 'Vehicle guide: 5700 Series local trains',
  },
};

function usageText(license: string, lang: Locale) {
  const m = VEHICLES_MESSAGES[lang];
  switch (license) {
    case 'Official operator public specifications (facts only; no logos or official images used)':
      return m.sourceOfficialUse;
    case 'AGPL-3.0-only (Lab A builders dual-licensed MIT / CC BY 4.0)':
      return m.sourceProceduralUse;
    default:
      return license;
  }
}

export function VehicleSources({
  sources,
  lang,
}: {
  sources: readonly SourceRecord[];
  lang: Locale;
}) {
  const m = VEHICLES_MESSAGES[lang];
  return (
    <section className={styles.infoBlock} aria-label={m.sourcesLabel}>
      <h4 className={styles.sectionHeading}>{m.sourcesLabel}</h4>
      <ul className={styles.plainList}>
        {sources.map((source) => {
          const title = sourceTitles[source.id]?.[lang] ?? source.title;
          return (
            <li key={source.id}>
              <strong>
                {source.url ? (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.sourceLink}
                  >
                    {title}
                  </a>
                ) : (
                  title
                )}
              </strong>
              {' · '}
              {source.publisher}
              <p className={styles.mutedNote}>{usageText(source.license, lang)}</p>
              {source.licenseUrl ? (
                <a
                  href={source.licenseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.sourceLink}
                >
                  {m.sourceTerms}
                </a>
              ) : null}
              <details className={styles.mutedNote}>
                <summary>{m.sourceOriginal}</summary>
                <div>{source.title}</div>
                <div>{source.attributionText}</div>
                <div>{source.license}</div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
