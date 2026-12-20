import type { Patient } from "./types";

// Missing or invalid values score 0 for their category (they are reported as data quality issues instead)
function calculateScore(patient: Patient): number {
    const { systolic, diastolic, temperature, age } = patient;
    const bpScore = systolic === null || diastolic === null ? 0 : bloodPressureRisk({ systolic, diastolic });
    const tempScore = temperatureRisk(temperature ?? NaN);
    const ageScore = ageRisk(age ?? NaN);
    return (bpScore ?? 0) + (tempScore ?? 0) + (ageScore ?? 0);
}

function bloodPressureRisk(bp: { systolic: number; diastolic: number }): number | null {
if (!bp) return null;
    const { systolic, diastolic } = bp;

    if (systolic < 120 && diastolic < 80) return 0;
    if (systolic >= 120 && systolic <= 129 && diastolic < 80) return 1;
    if (systolic >= 140|| diastolic >= 90 ) return 3;
    if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) return 2;

    return 0;
}
// Normal (≤99.5°F): 0 points
// Low Fever (99.6-100.9°F): 1 point
// High Fever (≥101.0°F): 2 points

function temperatureRisk(temp: number): number | null {
    if (typeof temp !== "number") return null;
    if (temp <= 99.5) return 0;
    if (temp >= 99.6 && temp <= 100.9) return 1;
    if (temp >= 101.0) return 2;

    return 0;
}

// Under 40 (<40 years): 0 points
// 40-65 (40-65 years, inclusive): 1 point
// Over 65 (>65 years): 2 points

function ageRisk(age: number): number | null {
    if (typeof age !== "number") return null;
    if (age < 40) return 0;
    if (age >= 40 && age <= 65) return 1;
    if (age > 65) return 2;

    return 0;
}

export { calculateScore, bloodPressureRisk, temperatureRisk, ageRisk };