import { describe, it, expect } from "vitest";
import { bloodPressureRisk, temperatureRisk, ageRisk, calculateScore } from "../src/score";
import type { Patient } from "../src/types";

const bp = (systolic: number, diastolic: number) => bloodPressureRisk({ systolic, diastolic });

describe("blood pressure stages at their boundaries", () => {
  it.each([
    // [systolic, diastolic, points]
    [119, 79, 0], // Normal: both just under the Elevated/Stage 1 limits
    [120, 79, 1], // Elevated starts at systolic 120
    [129, 79, 1], // Elevated ends at systolic 129
    [130, 79, 2], // Stage 1 starts at systolic 130
    [139, 79, 2], // Stage 1 ends at systolic 139
    [140, 79, 3], // Stage 2 starts at systolic 140
    [119, 80, 2], // Stage 1 starts at diastolic 80
    [119, 89, 2], // Stage 1 ends at diastolic 89
    [119, 90, 3], // Stage 2 starts at diastolic 90
  ])("%i/%i scores %i", (s, d, points) => {
    expect(bp(s, d)).toBe(points);
  });
});

describe("blood pressure where systolic and diastolic fall in different stages", () => {
  it.each([
    [125, 85, 2], // Elevated systolic + Stage 1 diastolic -> Stage 1
    [145, 85, 3], // Stage 2 systolic + Stage 1 diastolic -> Stage 2
    [135, 95, 3], // Stage 1 systolic + Stage 2 diastolic -> Stage 2
    [115, 92, 3], // Normal systolic + Stage 2 diastolic -> Stage 2
    [150, 70, 3], // Stage 2 systolic + Normal diastolic -> Stage 2
    [125, 80, 2], // Elevated systolic + Stage 1 diastolic at its lower edge -> Stage 1
  ])("%i/%i uses the higher stage and scores %i", (s, d, points) => {
    expect(bp(s, d)).toBe(points);
  });
});

describe("temperature bands at their boundaries", () => {
  it.each([
    [96.8, 0],
    [99.5, 0],  // top of Normal
    [99.6, 1],  // start of Low Fever
    [100.9, 1], // top of Low Fever
    [101.0, 2], // start of High Fever
    [104.2, 2],
  ])("%f°F scores %i", (temp, points) => {
    expect(temperatureRisk(temp)).toBe(points);
  });
});

describe("age bands at their boundaries", () => {
  it.each([
    [0, 0],
    [39, 0],  // top of Under 40
    [40, 1],  // start of 40-65
    [65, 1],  // 65 is inclusive
    [66, 2],  // Over 65
  ])("age %i scores %i", (age, points) => {
    expect(ageRisk(age)).toBe(points);
  });
});

describe("total score", () => {
  const patient = (over: Partial<Patient>): Patient => ({
    id: "P1", age: 30, systolic: 110, diastolic: 70, temperature: 98.6, ...over,
  });

  it("adds the three categories", () => {
    expect(calculateScore(patient({ age: 70, systolic: 150, diastolic: 95, temperature: 101.5 }))).toBe(7);
    expect(calculateScore(patient({}))).toBe(0);
  });

  it("scores missing blood pressure as 0 but still counts age and temperature", () => {
    expect(calculateScore(patient({ systolic: null, diastolic: null, age: 70, temperature: 101.5 }))).toBe(4);
  });

  it("scores missing age and temperature as 0", () => {
    expect(calculateScore(patient({ age: null, temperature: null, systolic: 150, diastolic: 95 }))).toBe(3);
  });

  it("scores a patient with every value missing as 0", () => {
    expect(calculateScore(patient({ age: null, systolic: null, diastolic: null, temperature: null }))).toBe(0);
  });
});
