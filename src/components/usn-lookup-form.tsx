"use client";

import { useState } from "react";

const TEST_LABELS: Record<string, string> = {
  MT1: "Module Test 1",
  MT2: "Module Test 2",
  MT3: "Module Test 3",
  MT4: "Module Test 4",
  MT5: "Module Test 5",
  IA1: "Internal Assessment 1",
  IA2: "Internal Assessment 2",
};

interface AttendanceRecord {
  date: string;
  status: string;
}

interface AttendanceData {
  records: AttendanceRecord[];
  totalClasses: number;
  presentCount: number;
  absentCount: number;
  percent: number | null;
}

interface MarkResult {
  student: { usn: string; name: string };
  marks: { id: string; test_key: string; marks: number; updated_at: string }[];
  ranks: Record<string, { rank: number; total: number }>;
  overallRank: { rank: number; total: number } | null;
  attendance: AttendanceData;
}

function getRankBadgeColor(rank: number, total: number) {
  const pct = ((total - rank + 1) / total) * 100;
  if (rank === 1) return "bg-yellow-400 text-yellow-900"; // Gold for 1st
  if (rank === 2) return "bg-gray-300 text-gray-800"; // Silver for 2nd
  if (rank === 3) return "bg-amber-600 text-white"; // Bronze for 3rd
  if (pct >= 75) return "bg-emerald-100 text-emerald-700";
  if (pct >= 50) return "bg-blue-100 text-blue-700";
  if (pct >= 25) return "bg-orange-100 text-orange-700";
  return "bg-red-100 text-red-700";
}

function RankBadge({ rank, total }: { rank: number; total: number }) {
  const color = getRankBadgeColor(rank, total);
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${color}`}>
      #{rank}
      <span className="font-normal opacity-70">/{total}</span>
    </span>
  );
}

export default function UsnLookupForm({ slug, color }: { slug: string; color: "blue" | "emerald" | "sky" }) {
  const [usn, setUsn] = useState("");
  const [result, setResult] = useState<MarkResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"marks" | "attendance">("marks");

  const colorMap = {
    blue: { ring: "focus:ring-blue-500", btn: "bg-blue-600 hover:bg-blue-700 shadow-blue-200/50", header: "bg-gradient-to-r from-blue-600 to-blue-500", card: "bg-blue-50 border border-blue-100", val: "text-blue-700", avg: "text-blue-600" },
    emerald: { ring: "focus:ring-emerald-500", btn: "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200/50", header: "bg-gradient-to-r from-emerald-600 to-emerald-500", card: "bg-emerald-50 border border-emerald-100", val: "text-emerald-700", avg: "text-emerald-600" },
    sky: { ring: "focus:ring-sky-500", btn: "bg-sky-600 hover:bg-sky-700 shadow-sky-200/50", header: "bg-gradient-to-r from-sky-600 to-sky-500", card: "bg-sky-50 border border-sky-100", val: "text-sky-700", avg: "text-sky-600" },
  };
  const c = colorMap[color];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);

    const trimmed = usn.trim().toUpperCase();
    if (trimmed.length < 3) {
      setError("USN must be at least 3 characters");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/marks/${encodeURIComponent(slug)}/${encodeURIComponent(trimmed)}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong");
        return;
      }

      setResult(data);
    } catch {
      setError("Failed to fetch marks. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // Build marks map from result
  const marksMap: Record<string, number> = {};
  result?.marks?.forEach((m) => {
    marksMap[m.test_key] = m.marks;
  });

  const moduleTests = ["MT1", "MT2", "MT3", "MT4", "MT5"];
  const internalTests = ["IA1", "IA2"];
  const hasMarks = result && result.marks.length > 0;

  // Calculate average marks
  const totalMarks = result?.marks?.reduce((sum, m) => sum + m.marks, 0) ?? 0;
  const avgMarks = result?.marks?.length ? Math.round(totalMarks / result.marks.length) : 0;

  function handleExportCSV() {
    if (!result) return;
    const lines: string[] = [];

    // Header info
    lines.push(`Student Report - ${slug.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}`);
    lines.push(`Name,${result.student.name}`);
    lines.push(`USN,${result.student.usn}`);
    lines.push("");

    // Marks section
    lines.push("--- MARKS ---");
    lines.push("Test,Marks,Rank");
    for (const key of [...moduleTests, ...internalTests]) {
      const val = marksMap[key];
      const rankInfo = result.ranks?.[key];
      lines.push(`${TEST_LABELS[key] || key},${val !== undefined ? val : "—"},${rankInfo ? `#${rankInfo.rank}/${rankInfo.total}` : "—"}`);
    }
    if (hasMarks) {
      lines.push(`Average,${avgMarks}/100,${result.overallRank ? `#${result.overallRank.rank}/${result.overallRank.total}` : "—"}`);
    }
    lines.push("");

    // Attendance section
    const att = result.attendance;
    lines.push("--- ATTENDANCE ---");
    lines.push(`Total Classes,${att.totalClasses}`);
    lines.push(`Present,${att.presentCount}`);
    lines.push(`Absent,${att.absentCount}`);
    lines.push(`Percentage,${att.percent !== null ? att.percent + "%" : "—"}`);
    lines.push("");
    lines.push("Date,Status");
    for (const rec of att.records) {
      const d = new Date(rec.date);
      const formatted = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
      lines.push(`${formatted},${rec.status === "present" ? "Present" : "Absent"}`);
    }

    const csv = lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${result.student.usn}_report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="w-full max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="usn" className="block text-sm font-medium text-gray-600 mb-1.5">
            Enter your USN
          </label>
          <input
            id="usn"
            type="text"
            value={usn}
            onChange={(e) => setUsn(e.target.value)}
            placeholder="e.g. 4PM23CS001"
            required
            className={`w-full px-4 py-3 border border-gray-200 rounded-xl bg-gray-50/50 focus:outline-none focus:ring-2 ${c.ring} focus:border-transparent focus:bg-white transition-all text-gray-800 placeholder:text-gray-300`}
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-lg">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className={`w-full ${c.btn} text-white py-3 px-4 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all font-medium shadow-md flex items-center justify-center gap-2`}
        >
          {loading ? (
            <>
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Looking up...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              View Marks
            </>
          )}
        </button>
      </form>

      {result && (
        <div className="mt-6 bg-white/80 backdrop-blur border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
          {/* Student Header */}
          <div className={`${c.header} px-4 sm:px-5 py-4 text-white`}>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center text-lg font-bold flex-shrink-0">
                {result.student.name.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-base sm:text-lg leading-tight truncate">{result.student.name}</h3>
                <p className="text-blue-200 text-xs sm:text-sm font-mono">{result.student.usn}</p>
              </div>
              {/* Export CSV */}
              <button
                type="button"
                onClick={handleExportCSV}
                title="Export CSV"
                className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors flex-shrink-0"
              >
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </button>
            </div>

            {/* Overall Rank & Average + Attendance Summary */}
            {(hasMarks || result.attendance.totalClasses > 0) && (
              <div className="mt-3 flex items-center gap-2 flex-wrap pt-3 border-t border-white/20">
                {result.overallRank && (
                  <div className="flex items-center gap-1.5 bg-white/15 rounded-lg px-2.5 py-1.5">
                    <svg className="w-3.5 h-3.5 text-yellow-300" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                    <span className="text-[11px] font-bold">Rank #{result.overallRank.rank}</span>
                    <span className="text-[11px] text-blue-200">/{result.overallRank.total}</span>
                  </div>
                )}
                {hasMarks && (
                  <div className="flex items-center gap-1.5 bg-white/15 rounded-lg px-2.5 py-1.5">
                    <span className="text-[11px] text-blue-200">Avg:</span>
                    <span className="text-[11px] font-bold">{avgMarks}/100</span>
                  </div>
                )}
                {result.attendance.percent !== null && (
                  <div className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${
                    result.attendance.percent >= 85 ? "bg-emerald-400/20" :
                    result.attendance.percent >= 75 ? "bg-amber-400/20" :
                    "bg-red-400/20"
                  }`}>
                    <svg className="w-3.5 h-3.5 text-white/80" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span className="text-[11px] font-bold">{result.attendance.percent}%</span>
                    <span className="text-[11px] text-blue-200">attend.</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Tab Switcher */}
          <div className="flex border-b border-gray-100">
            <button
              type="button"
              onClick={() => setActiveTab("marks")}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === "marks"
                  ? `${c.val} border-b-2 border-current bg-gray-50/50`
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              Marks
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("attendance")}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === "attendance"
                  ? "text-purple-700 border-b-2 border-purple-500 bg-purple-50/30"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              Attendance
            </button>
          </div>

          <div className="p-4 sm:p-5">
            {/* ===== MARKS TAB ===== */}
            {activeTab === "marks" && (
              <>
                {!hasMarks ? (
                  <div className="text-center py-4">
                    <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
                      <svg className="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-3-3v6" />
                      </svg>
                    </div>
                    <p className="text-gray-400 text-sm">No marks recorded yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Module Tests */}
                    <div>
                      <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Module Tests</h4>
                      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                        {moduleTests.map((key) => {
                          const val = marksMap[key];
                          const hasVal = val !== undefined;
                          const rankInfo = result.ranks?.[key];
                          return (
                            <div key={key} className={`rounded-xl p-2 sm:p-3 text-center relative ${hasVal ? c.card : "bg-gray-50 border border-gray-100"}`}>
                              <p className="text-[10px] sm:text-xs font-semibold text-gray-400 mb-0.5">{key}</p>
                              {hasVal ? (
                                <>
                                  <p className={`text-lg sm:text-xl font-bold ${c.val}`}>{val}</p>
                                  {rankInfo && (
                                    <div className="mt-1">
                                      <RankBadge rank={rankInfo.rank} total={rankInfo.total} />
                                    </div>
                                  )}
                                </>
                              ) : (
                                <p className="text-lg sm:text-xl font-bold text-gray-300">&mdash;</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Internal Assessments */}
                    <div>
                      <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Internal Assessments</h4>
                      <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                        {internalTests.map((key) => {
                          const val = marksMap[key];
                          const hasVal = val !== undefined;
                          const rankInfo = result.ranks?.[key];
                          return (
                            <div key={key} className={`rounded-xl p-3 text-center ${hasVal ? "bg-sky-50 border border-sky-100" : "bg-gray-50 border border-gray-100"}`}>
                              <p className="text-[10px] sm:text-xs font-semibold text-gray-400 mb-0.5">{TEST_LABELS[key]}</p>
                              {hasVal ? (
                                <>
                                  <p className="text-2xl font-bold text-sky-700">{val}</p>
                                  {rankInfo && (
                                    <div className="mt-1.5">
                                      <RankBadge rank={rankInfo.rank} total={rankInfo.total} />
                                    </div>
                                  )}
                                </>
                              ) : (
                                <p className="text-2xl font-bold text-gray-300">&mdash;</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Summary Footer */}
                    <div className="pt-3 border-t border-gray-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm text-gray-500">Tests completed</span>
                        <span className="text-xs sm:text-sm font-bold text-gray-700">
                          {Object.keys(marksMap).length} / 7
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm text-gray-500">Average marks</span>
                        <span className={`text-xs sm:text-sm font-bold ${c.avg}`}>{avgMarks} / 100</span>
                      </div>
                      {result.overallRank && (
                        <div className="flex items-center justify-between">
                          <span className="text-xs sm:text-sm text-gray-500">Average class rank</span>
                          <span className="text-xs sm:text-sm font-bold">
                            <RankBadge rank={result.overallRank.rank} total={result.overallRank.total} />
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ===== ATTENDANCE TAB ===== */}
            {activeTab === "attendance" && (
              <>
                {result.attendance.totalClasses === 0 ? (
                  <div className="text-center py-4">
                    <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
                      <svg className="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <p className="text-gray-400 text-sm">No attendance recorded yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Attendance Summary Cards */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl p-2.5 sm:p-3 text-center bg-emerald-50 border border-emerald-100">
                        <p className="text-lg sm:text-2xl font-bold text-emerald-700">{result.attendance.presentCount}</p>
                        <p className="text-[10px] sm:text-xs text-emerald-600 font-medium">Present</p>
                      </div>
                      <div className="rounded-xl p-2.5 sm:p-3 text-center bg-red-50 border border-red-100">
                        <p className="text-lg sm:text-2xl font-bold text-red-600">{result.attendance.absentCount}</p>
                        <p className="text-[10px] sm:text-xs text-red-500 font-medium">Absent</p>
                      </div>
                      <div className={`rounded-xl p-2.5 sm:p-3 text-center border ${
                        result.attendance.percent !== null && result.attendance.percent >= 85
                          ? "bg-emerald-50 border-emerald-100"
                          : result.attendance.percent !== null && result.attendance.percent >= 75
                            ? "bg-amber-50 border-amber-100"
                            : "bg-red-50 border-red-100"
                      }`}>
                        <p className={`text-lg sm:text-2xl font-bold ${
                          result.attendance.percent !== null && result.attendance.percent >= 85
                            ? "text-emerald-700"
                            : result.attendance.percent !== null && result.attendance.percent >= 75
                              ? "text-amber-700"
                              : "text-red-700"
                        }`}>
                          {result.attendance.percent ?? 0}%
                        </p>
                        <p className="text-[10px] sm:text-xs text-gray-500 font-medium">
                          {result.attendance.totalClasses} classes
                        </p>
                      </div>
                    </div>

                    {/* Attendance percentage bar */}
                    {result.attendance.percent !== null && (
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Attendance</span>
                          <span className={`text-xs font-bold ${
                            result.attendance.percent >= 85 ? "text-emerald-600" :
                            result.attendance.percent >= 75 ? "text-amber-600" : "text-red-600"
                          }`}>
                            {result.attendance.percent}%
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                          {/* eslint-disable-next-line react/forbid-dom-props */}
                          <div
                            className={`progress-fill h-full rounded-full transition-all ${
                              result.attendance.percent >= 85 ? "bg-emerald-500" :
                              result.attendance.percent >= 75 ? "bg-amber-500" : "bg-red-500"
                            }`}
                            style={{ "--progress-width": `${result.attendance.percent}%` } as React.CSSProperties}
                          />
                        </div>
                        {result.attendance.percent < 75 && (
                          <p className="text-[10px] text-red-500 font-medium mt-1">
                            ⚠ Below 75% minimum attendance requirement
                          </p>
                        )}
                      </div>
                    )}

                    {/* Per-date list */}
                    <div>
                      <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Date-wise Record</h4>
                      <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-100 divide-y divide-gray-50">
                        {result.attendance.records.map((rec) => {
                          const d = new Date(rec.date);
                          const day = d.toLocaleDateString("en-IN", { weekday: "short" });
                          const dateStr = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
                          const isPresent = rec.status === "present";
                          return (
                            <div
                              key={rec.date}
                              className={`flex items-center justify-between px-3 py-2 text-xs ${
                                isPresent ? "" : "bg-red-50/40"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-gray-400 font-medium w-8">{day}</span>
                                <span className="text-gray-700 font-semibold">{dateStr}</span>
                              </div>
                              {isPresent ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-semibold border border-emerald-100">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                  Present
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-600 text-[10px] font-semibold border border-red-100">
                                  <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                                  Absent
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Export footer */}
          <div className="px-4 sm:px-5 py-3 border-t border-gray-100 bg-gray-50/50">
            <button
              type="button"
              onClick={handleExportCSV}
              className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-gray-500 hover:text-gray-700 py-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Export Report as CSV
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
