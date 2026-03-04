"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveAttendance, getAttendanceForDate } from "@/actions/attendance";

interface Student {
  id: string;
  usn: string;
  name: string;
}

interface AttendanceSummary {
  totalDates: number;
  perStudent: Record<string, { present: number; absent: number; total: number }>;
}

interface AttendanceTableProps {
  students: Student[];
  slug: string;
  summary: AttendanceSummary;
}

export default function AttendanceTable({ students, slug, summary }: AttendanceTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ success: boolean; message: string } | null>(null);

  // Default date to today
  const today = new Date().toISOString().split("T")[0];
  const [selectedDate, setSelectedDate] = useState(today);
  const [absentIds, setAbsentIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [dateHasData, setDateHasData] = useState(false);

  // Load existing attendance when date changes
  useEffect(() => {
    let cancelled = false;
    async function loadAttendance() {
      setIsLoading(true);
      setFeedback(null);
      try {
        const records = await getAttendanceForDate(slug, selectedDate);
        if (cancelled) return;
        if (records.length > 0) {
          const absent = new Set(
            records.filter((r) => r.status === "absent").map((r) => r.studentId)
          );
          setAbsentIds(absent);
          setDateHasData(true);
        } else {
          setAbsentIds(new Set());
          setDateHasData(false);
        }
      } catch {
        if (!cancelled) {
          setAbsentIds(new Set());
          setDateHasData(false);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    loadAttendance();
    return () => { cancelled = true; };
  }, [selectedDate, slug]);

  function toggleAbsent(studentId: string) {
    setAbsentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
      } else {
        next.add(studentId);
      }
      return next;
    });
    setFeedback(null);
  }

  function markAllPresent() {
    setAbsentIds(new Set());
    setFeedback(null);
  }

  function handleSave() {
    startTransition(async () => {
      const result = await saveAttendance(slug, selectedDate, Array.from(absentIds));
      setFeedback(result);
      if (result.success) {
        setDateHasData(true);
        router.refresh();
      }
    });
  }

  const presentCount = students.length - absentIds.size;
  const absentCount = absentIds.size;

  return (
    <div>
      {/* Header Bar */}
      <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
        <div className="flex flex-col gap-3 sm:gap-4">
          {/* Row 1: Date picker */}
          <div className="flex items-center gap-2 sm:gap-3">
            <label htmlFor="att-date" className="text-xs sm:text-sm font-semibold text-gray-600 whitespace-nowrap">
              Date:
            </label>
            <input
              id="att-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="flex-1 sm:flex-none px-3 sm:px-4 py-2 sm:py-2.5 bg-white border border-gray-200 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent shadow-sm cursor-pointer min-w-0"
            />
            {dateHasData && (
              <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md sm:rounded-lg bg-purple-50 text-purple-600 text-[10px] sm:text-xs font-semibold flex-shrink-0">
                Saved
              </span>
            )}
          </div>

          {/* Row 2: Stats + Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg bg-emerald-50 text-emerald-700 text-[10px] sm:text-xs font-medium">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400" />
              {presentCount} present
            </span>
            <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg bg-red-50 text-red-600 text-[10px] sm:text-xs font-medium">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-red-400" />
              {absentCount} absent
            </span>
            {summary.totalDates > 0 && (
              <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg bg-gray-100 text-gray-500 text-[10px] sm:text-xs font-medium">
                {summary.totalDates} class{summary.totalDates !== 1 ? "es" : ""}
              </span>
            )}
            <div className="ml-auto flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={markAllPresent}
                className="text-[10px] sm:text-xs font-medium text-gray-500 hover:text-gray-700 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg hover:bg-gray-100 transition-colors whitespace-nowrap"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isPending || isLoading}
                className="bg-purple-600 hover:bg-purple-700 text-white px-3 sm:px-5 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl disabled:opacity-50 disabled:cursor-not-allowed font-semibold transition-all shadow-md shadow-purple-200/50 flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm whitespace-nowrap"
              >
                {isPending ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 sm:h-4 sm:w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                    <span className="hidden sm:inline">Saving...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Save<span className="hidden sm:inline"> Attendance</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Feedback */}
          {feedback && (
            <span className={`text-[10px] sm:text-xs font-medium px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg self-start ${
              feedback.success ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"
            }`}>
              {feedback.success ? "✓" : "✗"} {feedback.message}
            </span>
          )}
        </div>
      </div>

      {/* Instructions */}
      <div className="px-3 sm:px-6 py-2 sm:py-3 bg-purple-50/60 border-b border-purple-100/50">
        <p className="text-xs sm:text-sm font-medium text-gray-700">
          Check <span className="text-red-600 font-bold">absent</span> students.
          <span className="text-gray-400 ml-1 sm:ml-2 text-[10px] sm:text-xs">— Unchecked = present.</span>
        </p>
      </div>

      {/* Loading overlay */}
      {isLoading && (
        <div className="px-3 sm:px-6 py-3 sm:py-4 bg-gray-50 border-b border-gray-100 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
          <svg className="animate-spin h-3.5 w-3.5 sm:h-4 sm:w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
          Loading...
        </div>
      )}

      {/* Mobile Card Layout */}
      <div className="sm:hidden divide-y divide-gray-100">
        {students.map((student, index) => {
          const isAbsent = absentIds.has(student.id);
          const studentSummary = summary.perStudent[student.id];
          const attendancePercent = studentSummary && studentSummary.total > 0
            ? Math.round((studentSummary.present / studentSummary.total) * 100)
            : null;

          return (
            <label
              key={student.id}
              className={`flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-colors active:bg-gray-50 ${
                isAbsent ? "bg-red-50/40" : ""
              }`}
            >
              {/* Checkbox */}
              <input
                type="checkbox"
                checked={isAbsent}
                onChange={() => toggleAbsent(student.id)}
                className="w-5 h-5 rounded-md border-2 border-gray-300 text-red-500 focus:ring-red-400 focus:ring-2 cursor-pointer accent-red-500 flex-shrink-0"
              />
              {/* Index */}
              <span className="text-[10px] text-gray-300 font-mono w-5 text-right flex-shrink-0">{index + 1}</span>
              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium truncate ${isAbsent ? "text-red-700" : "text-gray-800"}`}>
                  {student.name}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] font-mono text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-medium">
                    {student.usn}
                  </span>
                  {attendancePercent !== null && (
                    <span className={`text-[10px] font-semibold ${
                      attendancePercent >= 85 ? "text-emerald-600" :
                      attendancePercent >= 75 ? "text-amber-600" :
                      "text-red-600"
                    }`}>
                      {attendancePercent}%
                    </span>
                  )}
                </div>
              </div>
              {/* Status badge */}
              {isAbsent ? (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-red-100 text-red-600 text-[10px] font-semibold flex-shrink-0">
                  <span className="w-1 h-1 rounded-full bg-red-400" />
                  A
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-semibold flex-shrink-0">
                  <span className="w-1 h-1 rounded-full bg-emerald-400" />
                  P
                </span>
              )}
            </label>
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
              <th className="px-4 py-3.5 text-center text-xs font-bold text-gray-400 uppercase tracking-wider w-28">
                Attendance %
              </th>
              <th className="px-4 py-3.5 text-center text-xs font-bold text-red-500 uppercase tracking-wider w-24">
                Absent
              </th>
              <th className="px-4 py-3.5 text-center text-xs font-bold text-gray-400 uppercase tracking-wider w-24">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {students.map((student, index) => {
              const isAbsent = absentIds.has(student.id);
              const studentSummary = summary.perStudent[student.id];
              const attendancePercent = studentSummary && studentSummary.total > 0
                ? Math.round((studentSummary.present / studentSummary.total) * 100)
                : null;

              return (
                <tr
                  key={student.id}
                  className={`transition-colors ${
                    isAbsent ? "bg-red-50/40" : "hover:bg-gray-50/50"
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
                    {attendancePercent !== null ? (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        attendancePercent >= 85 ? "bg-emerald-50 text-emerald-700" :
                        attendancePercent >= 75 ? "bg-amber-50 text-amber-700" :
                        "bg-red-50 text-red-700"
                      }`}>
                        {attendancePercent}%
                        <span className="ml-1 text-[10px] font-normal opacity-60">
                          ({studentSummary.present}/{studentSummary.total})
                        </span>
                      </span>
                    ) : (
                      <span className="text-xs text-gray-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <label className="inline-flex items-center justify-center cursor-pointer" title={`Mark ${student.name} absent`}>
                      <input
                        type="checkbox"
                        checked={isAbsent}
                        onChange={() => toggleAbsent(student.id)}
                        title={`Mark ${student.name} absent`}
                        className="w-5 h-5 rounded-md border-2 border-gray-300 text-red-500 focus:ring-red-400 focus:ring-2 cursor-pointer accent-red-500"
                      />
                    </label>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {isAbsent ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 text-red-600 text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                        Absent
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Present
                      </span>
                    )}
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
