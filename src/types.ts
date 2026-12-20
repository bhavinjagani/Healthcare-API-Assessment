// src/types.ts — match field names to what your smoke test printed
export interface RawPatient {          // what the API *might* send
  patient_id?: unknown;
  name?: unknown;
  age?: unknown;
  gender?: unknown;
  blood_pressure?: unknown;
  temperature?: unknown;
  visit_date?: unknown;
  diagnosis?: unknown;
  medications?: unknown;

}

export interface Patient {             // after parse.ts cleans it
  id: string;
  age: number | null;
  systolic: number | null;
  diastolic: number | null;
  temperature: number | null;
}

export interface SubmissionPayload {
  high_risk_patients: string[];   // total risk score >= 4
  fever_patients: string[];       // temperature >= 99.6°F
  data_quality_issues: string[];  // invalid or missing age, blood pressure or temperature
}
