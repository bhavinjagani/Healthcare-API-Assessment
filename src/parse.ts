import { RawPatient, Patient } from "./types";

function parseNumber(value: string): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const text = value.trim();
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}
function parseBP(value: string): { systolic: number; diastolic: number } | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const match = /^(\d+)\/(\d+)$/.exec(text);
  if (!match) return null;
  const systolic = parseNumber(match[1]);
  const diastolic = parseNumber(match[2]);
  if (systolic === null || diastolic === null) return null;
  return { systolic, diastolic };
}

function parsePatient(raw: RawPatient): Patient | null {
  if (!raw.patient_id || typeof raw.patient_id !== "string") return null;
  const id = raw.patient_id;
  const age = parseNumber(raw.age as string) ?? null;
  const bp = parseBP(raw.blood_pressure as string);
  const systolic = bp?.systolic ?? null;
  const diastolic = bp?.diastolic ?? null;
  const temperature = parseNumber(raw.temperature as string) ?? null;

  return { id, age, systolic, diastolic, temperature };
}

export { parseNumber, parseBP,parsePatient };