// Test configuration — shared across all subjects
// 5 Module Tests + 2 Internal Assessments

export const TEST_TYPES = [
  { key: "MT1", label: "Module Test 1", short: "MT1", color: "indigo" },
  { key: "MT2", label: "Module Test 2", short: "MT2", color: "blue" },
  { key: "MT3", label: "Module Test 3", short: "MT3", color: "violet" },
  { key: "MT4", label: "Module Test 4", short: "MT4", color: "purple" },
  { key: "MT5", label: "Module Test 5", short: "MT5", color: "fuchsia" },
  { key: "IA1", label: "Internal Assessment 1", short: "IA1", color: "amber" },
  { key: "IA2", label: "Internal Assessment 2", short: "IA2", color: "orange" },
] as const;

export type TestKey = (typeof TEST_TYPES)[number]["key"];

export const MODULE_TESTS = TEST_TYPES.filter((t) => t.key.startsWith("MT"));
export const INTERNAL_TESTS = TEST_TYPES.filter((t) => t.key.startsWith("IA"));

export const MAX_MARKS = 100;
