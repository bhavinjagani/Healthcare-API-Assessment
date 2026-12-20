import { describe, it, expect, vi } from "vitest";

// payload.ts imports config.ts, which throws without a .env file: give it fake values
vi.mock("../src/config", () => ({ config: { apiKey: "test-key", baseUrl: "https://api.test" } }));

import { parsePatient } from "../src/parse";
import { buildPayload } from "../src/payload";
import type { Patient, RawPatient } from "../src/types";

const valid: RawPatient = {
  patient_id: "OK1", name: "Valid, Val", age: 30, gender: "F",
  blood_pressure: "110/70", temperature: 98.6,
};

const run = (raws: RawPatient[]) =>
  buildPayload(raws.map(parsePatient).filter((p): p is Patient => p !== null));

describe("invalid and missing values", () => {
  const cases: [string, Partial<RawPatient>][] = [
    ["blood pressure missing", { blood_pressure: undefined }],
    ["blood pressure null", { blood_pressure: null }],
    ["blood pressure empty", { blood_pressure: "" }],
    ["blood pressure missing diastolic", { blood_pressure: "150/" }],
    ["blood pressure missing systolic", { blood_pressure: "/90" }],
    ["blood pressure not numbers", { blood_pressure: "INVALID" }],
    ["blood pressure N/A", { blood_pressure: "N/A" }],
    ["age missing", { age: undefined }],
    ["age null", { age: null }],
    ["age empty", { age: "" }],
    ["age in words", { age: "fifty-five" }],
    ["age unknown", { age: "unknown" }],
    ["temperature missing", { temperature: undefined }],
    ["temperature null", { temperature: null }],
    ["temperature error text", { temperature: "TEMP_ERROR" }],
    ["temperature invalid", { temperature: "invalid" }],
  ];

  it.each(cases)("%s: reported as a data quality issue", (_label, change) => {
    const result = run([{ ...valid, patient_id: "BAD", ...change }]);
    expect(result.data_quality_issues).toEqual(["BAD"]);
  });

  it.each(cases)("%s: that value scores 0", (_label, change) => {
    const parsed = parsePatient({ ...valid, patient_id: "BAD", ...change });
    expect(parsed).not.toBeNull();
    const fields = ["age", "systolic", "diastolic", "temperature"] as const;
    expect(fields.some((f) => parsed![f] === null)).toBe(true);
  });

  it("a valid patient is not a data quality issue", () => {
    expect(run([valid]).data_quality_issues).toEqual([]);
  });

  it("invalid blood pressure does not hide a high risk from age and fever", () => {
    const result = run([{ ...valid, patient_id: "OLDFEVER", blood_pressure: "150/", age: 70, temperature: 101.2 }]);
    expect(result.high_risk_patients).toEqual(["OLDFEVER"]);   // 0 + 2 + 2 = 4
    expect(result.data_quality_issues).toEqual(["OLDFEVER"]);
  });
});

describe("buildPayload lists", () => {
  it("puts a score of exactly 4 in high risk and 3 out of it", () => {
    const result = run([
      { ...valid, patient_id: "FOUR", age: 70, blood_pressure: "125/79", temperature: 99.8 },  // 2 + 1 + 1
      { ...valid, patient_id: "THREE", age: 50, blood_pressure: "125/79", temperature: 99.8 }, // 1 + 1 + 1
    ]);
    expect(result.high_risk_patients).toEqual(["FOUR"]);
  });

  it("puts 99.6°F and above in fever, 99.5°F out", () => {
    const result = run([
      { ...valid, patient_id: "T995", temperature: 99.5 },
      { ...valid, patient_id: "T996", temperature: 99.6 },
      { ...valid, patient_id: "T1012", temperature: 101.2 },
    ]);
    expect(result.fever_patients).toEqual(["T996", "T1012"]);
  });

  it("accepts numbers sent as numeric strings", () => {
    const result = run([{ ...valid, patient_id: "STR", age: " 70 ", temperature: "101.0", blood_pressure: " 140/90 " }]);
    expect(result).toEqual({ high_risk_patients: ["STR"], fever_patients: ["STR"], data_quality_issues: [] });
  });

  it("drops records with no usable patient id", () => {
    expect(run([{ ...valid, patient_id: undefined }, { ...valid, patient_id: 42 }])).toEqual({
      high_risk_patients: [], fever_patients: [], data_quality_issues: [],
    });
  });
});
