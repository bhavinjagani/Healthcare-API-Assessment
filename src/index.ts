import { config } from './config';
import { fetchAllData } from './client';
import { parsePatient } from './parse';
import { calculateScore } from './score';
import { buildPayload, submitPayload } from './payload'
import type { Patient } from "./types";

async function main() {
const url = `${config.baseUrl}/patients`;
const options: RequestInit = {
  headers: {
    'x-api-key': config.apiKey,
  },
}
  const raw = await fetchAllData(url, options);     
  const patients: Patient[] = raw
    .map(parsePatient)
    .filter((p): p is Patient => p !== null);       // drop records parsePatient rejected (no valid id)
  const payload = buildPayload(patients);


  if (!process.argv.includes('--submit')) {
    console.log('Dry run: nothing was submitted. Run `npm start -- --submit` to send this payload.');
    return;
  }
  const result = await submitPayload(config.baseUrl, payload);
  console.log('Submission response:');
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});