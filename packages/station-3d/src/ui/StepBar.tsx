import type { Locale, StationRouteStep } from '@senkiro/contracts';
import { linkKindLabel, t } from '../i18n.ts';
import styles from './StationExplorer.module.css';

interface Props {
  step: StationRouteStep;
  count: number;
  locale: Locale;
  destination: string | null;
  onStep: (index: number) => void;
}

export function StepBar({ step, count, locale, destination, onStep }: Props) {
  const { index, kind } = step;
  const caption =
    locale === 'zh-CN'
      ? `第 ${index + 1} / ${count} 步`
      : locale === 'ja'
        ? `${index + 1} / ${count} ステップ`
        : `Step ${index + 1} of ${count}`;
  return (
    <nav aria-label={t(locale, 'steps')} className={styles.stepBar}>
      <button
        type="button"
        aria-label={t(locale, 'previousStep')}
        disabled={index === 0}
        onClick={() => onStep(index - 1)}
      >
        ‹
      </button>
      <p aria-live="polite">
        {caption} · {destination ?? linkKindLabel(locale, kind)}
      </p>
      <button
        type="button"
        aria-label={t(locale, 'nextStep')}
        disabled={index + 1 >= count}
        onClick={() => onStep(index + 1)}
      >
        ›
      </button>
    </nav>
  );
}
