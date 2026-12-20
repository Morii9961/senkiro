/**
 * Trilingual copy for the line symbols and station-number badges wired outside Atlas
 * (P3.5-W5-S1): the badge's accessible name and the credit block in the Atlas data status.
 * The credit line itself reuses Atlas's `symbolCredit` template, so every credit reads the same.
 */
import type { Locale } from '@senkiro/contracts';

export interface OfficialSymbolMessages {
  /** Accessible name prefix of a station-number badge, e.g. "站号 B01". */
  stationNumber: string;
  /** Heading of the line-symbol credits in the Atlas data status. */
  creditsHeading: string;
}

export const OFFICIAL_SYMBOL_MESSAGES: Readonly<Record<Locale, OfficialSymbolMessages>> = {
  'zh-CN': {
    stationNumber: '站号',
    creditsHeading: '线路记号署名',
  },
  ja: {
    stationNumber: '駅ナンバー',
    creditsHeading: '路線記号のクレジット',
  },
  en: {
    stationNumber: 'Station number',
    creditsHeading: 'Line symbol credits',
  },
};
