import type { Patient,SubmissionPayload } from "./types";
import { calculateScore } from "./score";
import { config } from "./config";


function buildPayload(patients: Patient[]): SubmissionPayload {
  const payload: SubmissionPayload = {
    high_risk_patients: [],
    fever_patients: [],
    data_quality_issues: [],
  };

  for (const p of patients) {
    const score = calculateScore(p);
    if (score !== null && score >= 4) payload.high_risk_patients.push(p.id);
    if (p.temperature !== null && p.temperature >= 99.6) payload.fever_patients.push(p.id);
    if (p.age === null || p.systolic === null || p.diastolic === null || p.temperature === null) {
      payload.data_quality_issues.push(p.id);
    }
  }
  return payload;
}

async function submitPayload(baseUrl: string, payload: SubmissionPayload): Promise<unknown> {
  const res = await fetch(`${baseUrl}/submit-assessment`, {
    method: "POST",
    headers: { "x-api-key": config.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Submit failed (${res.status}): ${JSON.stringify(body)}`);
  return body;
}

export { buildPayload, submitPayload };
