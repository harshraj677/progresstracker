"use client";

import { useState, useEffect, useTransition, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { bulkSaveMarks, saveSingleMark, deleteSingleMark } from "@/actions/marks";
import { TEST_TYPES, type TestKey } from "@/lib/test-config";

interface Student {
  id: string;
  usn: string;
  name: string;
}

interface BulkMarkTableProps {
  students: Student[];
  existingMarks: Record<string, Record<string, number>>; // student_id -> { testKey -> marks }
  slug: string;
}

export default function BulkMarkTable({ students, existingMarks, slug }: BulkMarkTableProps) {
  const router = useRouter();

  const [marksMap, setMarksMap] = useState<Record<string, Record<string, string>>>(() => {
    const initial: Record<string, Record<string, string>> = {};
    for (const s of students) {
      initial[s.id] = {};
      for (const t of TEST_TYPES) {
        initial[s.id][t.key] = existingMarks[s.id]?.[t.key] !== undefined
          ? String(existingMarks[s.id][t.key])
          : "";
      }
    }
    return initial;
  });

  const [cellStates, setCellStates] = useState<Record<string, "saving" | "deleting" | "saved" | "deleted" | "error" | null>>({});
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ success: boolean; message: string } | null>(null);
  const [activeTest, setActiveTest] = useState<TestKey>("MT1");

  // Sync local state when server data changes
  const prevMarksRef = useRef(existingMarks);
  useEffect(() => {
    const prev = prevMarksRef.current;
    if (prev === existingMarks) return;
    prevMarksRef.current = existingMarks;
    setMarksMap((current) => {
      const updated = { ...current };
      for (const s of students) {
        if (!updated[s.id]) updated[s.id] = {};
        for (const t of TEST_TYPES) {
          const dbVal = existingMarks[s.id]?.[t.key];
          const prevDbVal = prev[s.id]?.[t.key];
          if (dbVal !== prevDbVal) {
            updated[s.id] = { ...updated[s.id], [t.key]: dbVal !== undefined ? String(dbVal) : "" };
          }
        }
      }
      return updated;
    });
  }, [existingMarks, students]);

  const cellKey = (studentId: string, testKey: string) => `${studentId}_${testKey}`;

  function handleChange(studentId: string, testKey: string, value: string) {
    setMarksMap((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [testKey]: value },
    }));
    setFeedback(null);
    setCellStates((prev) => ({ ...prev, [cellKey(studentId, testKey)]: null }));
  }

  const handleSaveCell = useCallback(async (studentId: string, testKey: string) => {
    const val = marksMap[studentId]?.[testKey]?.trim();
    if (!val) return;
    const num = Number(val);
    if (isNaN(num) || num < 0 || num > 100) return;
    const key = cellKey(studentId, testKey);
    setCellStates((prev) => ({ ...prev, [key]: "saving" }));
    const result = await saveSingleMark(studentId, slug, testKey, num);
    setCellStates((prev) => ({ ...prev, [key]: result.success ? "saved" : "error" }));
    if (result.success) {
      router.refresh();
      setTimeout(() => setCellStates((prev) => ({ ...prev, [key]: null })), 2000);
    }
  }, [marksMap, router, slug]);

  const handleDeleteCell = useCallback(async (studentId: string, testKey: string) => {
    const key = cellKey(studentId, testKey);
    setCellStates((prev) => ({ ...prev, [key]: "deleting" }));
    const result = await deleteSingleMark(studentId, slug, testKey);
    if (result.success) {
      setMarksMap((prev) => ({
        ...prev,
        [studentId]: { ...prev[studentId], [testKey]: "" },
      }));
      setCellStates((prev) => ({ ...prev, [key]: "deleted" }));
      router.refresh();
      setTimeout(() => setCellStates((prev) => ({ ...prev, [key]: null })), 2000);
    } else {
      setCellStates((prev) => ({ ...prev, [key]: "error" }));
    }
  }, [router, slug]);

  function handleSaveAll() {
    const entries: { student_id: string; test_key: string; marks: number }[] = [];
    for (const s of students) {
      const val = marksMap[s.id]?.[activeTest]?.trim();
      if (val !== "" && val !== undefined) {
        const num = Number(val);
        if (!isNaN(num) && num >= 0 && num <= 100) {
          entries.push({ student_id: s.id, test_key: activeTest, marks: num });
        }
      }
    }
    if (entries.length === 0) {
      setFeedback({ success: false, message: "No valid marks to save" });
      return;
    }
    startTransition(async () => {
      const result = await bulkSaveMarks(slug, entries);
      setFeedback(result);
      if (result.success) router.refresh();
    });
  }

  const activeFilledCount = students.filter((s) => {
    const val = marksMap[s.id]?.[activeTest]?.trim();
    return val !== "" && val !== undefined;
  }).length;

  const activeSavedCount = students.filter((s) => {
    return existingMarks[s.id]?.[activeTest] !== undefined;
  }).length;

  const activeTestInfo = TEST_TYPES.find((t) => t.key === activeTest);

  return (
    <div>
      {/* Test Selector + Stats Bar */}
      <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
        <div className="flex flex-col gap-3 sm:gap-4">
          {/* Row 1: Dropdown + Save */}
          <div className="flex items-center gap-2 sm:gap-3">
            <label htmlFor="test-select" className="text-xs sm:text-sm font-semibold text-gray-600 whitespace-nowrap">
              Test:
            </label>
            <select
              id="test-select"
              value={activeTest}
              onChange={(e) => { setActiveTest(e.target.value as TestKey); setFeedback(null); }}
              className="flex-1 sm:flex-none px-3 sm:px-4 py-2 sm:py-2.5 bg-white border border-gray-200 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm cursor-pointer sm:min-w-[220px]"
            >
              <optgroup label="Module Tests">
                {TEST_TYPES.filter(t => t.key.startsWith("MT")).map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label} ({students.filter(s => existingMarks[s.id]?.[t.key] !== undefined).length}/{students.length})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Internal Assessments">
                {TEST_TYPES.filter(t => t.key.startsWith("IA")).map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label} ({students.filter(s => existingMarks[s.id]?.[t.key] !== undefined).length}/{students.length})
                  </option>
                ))}
              </optgroup>
            </select>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isPending || activeFilledCount === 0}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg sm:rounded-xl disabled:opacity-50 disabled:cursor-not-allowed font-semibold transition-all shadow-md shadow-blue-200/50 flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm whitespace-nowrap ml-auto"
            >
              {isPending ? (
                <>
                  <svg className="animate-spin h-3.5 w-3.5 sm:h-4 sm:w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  <span className="hidden sm:inline">Saving...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Save <span className="hidden sm:inline">All {activeTest}</span>
                </>
              )}
            </button>
          </div>

          {/* Row 2: Stats chips + feedback */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg bg-emerald-50 text-emerald-700 text-[10px] sm:text-xs font-medium">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400" />
              {activeSavedCount} saved
            </span>
            <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg bg-amber-50 text-amber-700 text-[10px] sm:text-xs font-medium">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-amber-400" />
              {activeFilledCount - activeSavedCount > 0 ? activeFilledCount - activeSavedCount : 0} unsaved
            </span>
            <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg bg-gray-100 text-gray-500 text-[10px] sm:text-xs font-medium">
              {students.length - activeFilledCount} empty
            </span>
            {feedback && (
              <span className={`text-[10px] sm:text-xs font-medium px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg ${
                feedback.success ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"
              }`}>
                {feedback.success ? "✓" : "✗"} {feedback.message}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Active test label */}
      <div className="px-3 sm:px-6 py-2 sm:py-3 bg-blue-50/60 border-b border-blue-100/50">
        <p className="text-xs sm:text-sm font-medium text-gray-700">
          Entering marks for{" "}
          <span className="text-blue-700 font-bold">{activeTestInfo?.label}</span>
          <span className="text-gray-400 ml-1 sm:ml-2 text-[10px] sm:text-xs">— Max 100</span>
        </p>
      </div>

      {/* Mobile Card Layout */}
      <div className="sm:hidden divide-y divide-gray-100">
        {students.map((student, index) => {
          const activeVal = marksMap[student.id]?.[activeTest]?.trim() ?? "";
          const num = Number(activeVal);
          const isFilled = activeVal !== "";
          const isValid = isFilled && !isNaN(num) && num >= 0 && num <= 100;
          const key = cellKey(student.id, activeTest);
          const state = cellStates[key];
          const hasSavedInDb = existingMarks[student.id]?.[activeTest] !== undefined;
          const savedVal = existingMarks[student.id]?.[activeTest];

          return (
            <div
              key={student.id}
              className={`px-3 py-2.5 transition-colors ${
                state === "saved" ? "bg-emerald-50/50" :
                state === "deleted" ? "bg-red-50/30" :
                isFilled && isValid ? "bg-blue-50/30" : ""
              }`}
            >
              <div className="flex items-center gap-2.5">
                {/* Index + Info */}
                <span className="text-[10px] text-gray-300 font-mono w-5 text-right flex-shrink-0">{index + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{student.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-mono text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-medium">
                      {student.usn}
                    </span>
                    {hasSavedInDb ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-semibold">
                        <span className="w-1 h-1 rounded-full bg-emerald-400" />
                        {savedVal}
                      </span>
                    ) : isFilled ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 font-semibold">
                        <span className="w-1 h-1 rounded-full bg-amber-400" />
                        Draft
                      </span>
                    ) : null}
                  </div>
                </div>
                {/* Input + Actions */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={marksMap[student.id]?.[activeTest] ?? ""}
                    onChange={(e) => handleChange(student.id, activeTest, e.target.value)}
                    placeholder="0–100"
                    className={`w-16 px-2 py-1.5 border-2 rounded-lg text-xs text-center font-mono font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent ${
                      isFilled && !isValid
                        ? "border-red-300 bg-red-50 text-red-600"
                        : hasSavedInDb
                          ? "border-emerald-200 bg-emerald-50/50 text-emerald-700"
                          : isFilled
                            ? "border-blue-200 bg-blue-50/50 text-blue-700"
                            : "border-gray-200 bg-white text-gray-700"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveCell(student.id, activeTest)}
                    disabled={!isFilled || !isValid || state === "saving"}
                    title="Save"
                    className="w-7 h-7 rounded-lg flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200/50"
                  >
                    {state === "saving" ? (
                      <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                    ) : state === "saved" ? (
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                    ) : (
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCell(student.id, activeTest)}
                    disabled={!hasSavedInDb || state === "deleting"}
                    title="Delete"
                    className="w-7 h-7 rounded-lg flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed bg-red-50 text-red-500 hover:bg-red-100 border border-red-200/50"
                  >
                    {state === "deleting" ? (
                      <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                    ) : state === "deleted" ? (
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                    ) : (
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50/80 border-b border-gray-100">
              <th className="px-4 py-3.5 text-left text-xs font-bold text-gray-400 uppercase tracking-wider w-14">#</th>
              <th className="px-4 py-3.5 text-left text-xs font-bold text-gray-400 uppercase tracking-wider w-36">USN</th>
              <th className="px-4 py-3.5 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">Student Name</th>
              <th className="px-4 py-3.5 text-center text-xs font-bold text-gray-400 uppercase tracking-wider w-20">Status</th>
              <th className="px-4 py-3.5 text-center text-xs font-bold text-blue-600 uppercase tracking-wider w-32">
                {activeTest} Marks
              </th>
              <th className="px-4 py-3.5 text-center text-xs font-bold text-gray-400 uppercase tracking-wider w-28">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {students.map((student, index) => {
              const activeVal = marksMap[student.id]?.[activeTest]?.trim() ?? "";
              const num = Number(activeVal);
              const isFilled = activeVal !== "";
              const isValid = isFilled && !isNaN(num) && num >= 0 && num <= 100;
              const key = cellKey(student.id, activeTest);
              const state = cellStates[key];
              const hasSavedInDb = existingMarks[student.id]?.[activeTest] !== undefined;
              const savedVal = existingMarks[student.id]?.[activeTest];

              return (
                <tr
                  key={student.id}
                  className={`transition-colors ${
                    state === "saved" ? "bg-emerald-50/50" :
                    state === "deleted" ? "bg-red-50/30" :
                    isFilled && isValid ? "bg-blue-50/30" : "hover:bg-gray-50/50"
                  }`}
                >
                  <td className="px-4 py-3 text-sm text-gray-300 font-mono">{index + 1}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-mono text-blue-600 bg-blue-50 px-2 py-1 rounded-md font-medium">
                      {student.usn}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-gray-800">
                    {student.name}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {hasSavedInDb ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        {savedVal}
                      </span>
                    ) : isFilled ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                        Draft
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50 text-gray-400 text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-300" />
                        Empty
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={marksMap[student.id]?.[activeTest] ?? ""}
                      onChange={(e) => handleChange(student.id, activeTest, e.target.value)}
                      placeholder="0–100"
                      className={`w-24 px-3 py-2 border-2 rounded-xl text-sm text-center font-mono font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent ${
                        isFilled && !isValid
                          ? "border-red-300 bg-red-50 text-red-600"
                          : hasSavedInDb
                            ? "border-emerald-200 bg-emerald-50/50 text-emerald-700"
                            : isFilled
                              ? "border-blue-200 bg-blue-50/50 text-blue-700"
                              : "border-gray-200 bg-white text-gray-700"
                      }`}
                    />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSaveCell(student.id, activeTest)}
                        disabled={!isFilled || !isValid || state === "saving"}
                        title="Save"
                        className="w-8 h-8 rounded-lg flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200/50"
                      >
                        {state === "saving" ? (
                          <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                        ) : state === "saved" ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCell(student.id, activeTest)}
                        disabled={!hasSavedInDb || state === "deleting"}
                        title="Delete"
                        className="w-8 h-8 rounded-lg flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed bg-red-50 text-red-500 hover:bg-red-100 border border-red-200/50"
                      >
                        {state === "deleting" ? (
                          <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                        ) : state === "deleted" ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
