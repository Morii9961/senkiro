/** Child process of the municipality step: `municipality-worker.ts <stations.json> <PP>`. */
import { readFileSync } from 'node:fs';
import { runPrefectureJob, type StationPoint } from './municipality-job.ts';

const [stationsFile, prefecture] = process.argv.slice(2);
if (stationsFile === undefined || prefecture === undefined) {
  throw new Error('Usage: municipality-worker.ts <stations.json> <prefecture code>');
}
runPrefectureJob(prefecture, JSON.parse(readFileSync(stationsFile, 'utf8')) as StationPoint[]);
