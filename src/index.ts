import { config } from './config';
import { fetchAllData } from './client';
import { parsePatient } from './parse';
import { calculateScore } from './score';
import {buildPayload} from './payload'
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

}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});