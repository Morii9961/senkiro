import type { Locale } from '@senkiro/contracts';
import styles from '../../modules/modules.module.css';
import { PROFILE_MESSAGES } from './profile-messages.ts';

/** Rides of another device arrived while a ride is being entered; the user decides when. */
export default function NewRidesNotice({ lang, onShow }: { lang: Locale; onShow: () => void }) {
  const copy = PROFILE_MESSAGES[lang];
  return (
    <div className={styles.section} data-new-rides="">
      <p className={styles.notice} role="status">
        {copy.newRides}
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={onShow}>
          {copy.showNewRides}
        </button>
      </div>
    </div>
  );
}
