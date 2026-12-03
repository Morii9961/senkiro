import {
  JourneyRepository,
  type JourneyRepositoryOptions,
  type LocalDbDriver,
} from '@senkiro/local-db';
import { createJourneyWrites } from './writes.ts';

export async function openJourneyStore(driver: LocalDbDriver, options: JourneyRepositoryOptions) {
  await JourneyRepository.open(driver, options);
  return createJourneyWrites(driver, options.nodeId, options.now ?? Date.now);
}
