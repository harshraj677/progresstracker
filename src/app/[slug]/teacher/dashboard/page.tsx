import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSubjectBySlug, getSubjectByTeacherEmail } from "@/lib/subjects";
import BulkMarkTable from "@/components/bulk-mark-table";
import AttendanceTable from "@/components/attendance-table";
import DashboardTabs from "@/components/dashboard-tabs";
import LogoutButton from "@/components/logout-button";
import { TEST_TYPES } from "@/lib/test-config";
import { getAttendanceSummary } from "@/actions/attendance";
import type { Student, Mark } from "@/lib/types";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function DashboardPage({ params }: PageProps) {
  const { slug } = await params;
  const subject = getSubjectBySlug(slug);
  if (!subject) notFound();

  const session = await getSession();
  if (!session) redirect(`/${slug}/teacher/login`);

  // Verify this teacher owns this subject
  const teacherSubject = getSubjectByTeacherEmail(session.email);
  if (!teacherSubject || teacherSubject.slug !== slug) {
    redirect(`/${teacherSubject?.slug || slug}/teacher/dashboard`);
  }

  const sql = getDb();

  const students = await sql`
    SELECT id, usn, name, created_at FROM students
    ORDER BY usn ASC
  ` as unknown as Student[];

  const studentIds = students.map((s) => s.id);

  // Only fetch marks for this subject
  let marks: Mark[] = [];
  if (studentIds.length > 0) {
    marks = await sql`
      SELECT id, student_id, subject_slug, test_key, marks, created_at, updated_at FROM marks
      WHERE subject_slug = ${slug} AND student_id = ANY(${studentIds})
    ` as unknown as Mark[];
  }

  // Map: student_id -> { testKey -> marks }
  const marksByStudent: Record<string, Record<string, number>> = {};
  marks.forEach((mark: Mark) => {
    if (!marksByStudent[mark.student_id]) {
      marksByStudent[mark.student_id] = {};
    }
    marksByStudent[mark.student_id][mark.test_key] = mark.marks;
  });

  // Fetch attendance summary
  const attendanceSummary = await getAttendanceSummary(slug);

  const totalStudents = (students || []).length;

  const fullyMarked = (students || []).filter((s: Student) => {
    const sm = marksByStudent[s.id];
    if (!sm) return false;
    return TEST_TYPES.every((t) => sm[t.key] !== undefined);
  }).length;

  const totalMarksEntered = marks.length;
  const totalPossible = totalStudents * TEST_TYPES.length;

  const studentList = (students || []).map((s: Student) => ({
    id: s.id,
    usn: s.usn,
    name: s.name,
  }));

  const colorMap = {
    blue: { gradient: "bg-gradient-to-br from-blue-600 to-sky-500 shadow-blue-500/20", stat: "bg-blue-100 text-blue-600", tag: "bg-blue-50 text-blue-600" },
    emerald: { gradient: "bg-gradient-to-br from-emerald-600 to-teal-500 shadow-emerald-500/20", stat: "bg-emerald-100 text-emerald-600", tag: "bg-emerald-50 text-emerald-600" },
    sky: { gradient: "bg-gradient-to-br from-sky-600 to-cyan-500 shadow-sky-500/20", stat: "bg-sky-100 text-sky-600", tag: "bg-sky-50 text-sky-600" },
  };
  const c = colorMap[subject.color];

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-4 sm:py-5 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl ${c.gradient} flex items-center justify-center shadow-lg flex-shrink-0`}>
              {subject.icon === "brain" ? (
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5m-4.75-11.396c.251.023.501.05.75.082M12 3a9 9 0 019 9m-9-9a9 9 0 00-9 9m9 9a9 9 0 01-9-9m9 9a9 9 0 009-9" />
                </svg>
              ) : subject.icon === "link" ? (
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.86-2.54a4.5 4.5 0 00-1.242-7.244l-4.5-4.5a4.5 4.5 0 00-6.364 6.364L4.757 8.25" />
                </svg>
              ) : (
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.25 15a4.5 4.5 0 004.5 4.5H18a3.75 3.75 0 001.332-7.257 3 3 0 00-3.758-3.848 5.25 5.25 0 00-10.233 2.33A4.502 4.502 0 002.25 15z" />
                </svg>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-gray-900 truncate">{subject.name}</h1>
              <p className="text-gray-400 text-xs sm:text-sm truncate">{subject.teacherName} &middot; {subject.code}</p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-4 sm:space-y-6">
        {/* Stats Row */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-4">
          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex-shrink-0 ${c.stat.split(' ')[0]} flex items-center justify-center`}>
                <svg className={`w-4 h-4 sm:w-5 sm:h-5 ${c.stat.split(' ')[1]}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-bold text-gray-900">{totalStudents}</p>
                <p className="text-[10px] sm:text-xs text-gray-400 uppercase tracking-wider truncate">Students</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-emerald-100 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-bold text-emerald-600">{fullyMarked}</p>
                <p className="text-[10px] sm:text-xs text-gray-400 uppercase tracking-wider truncate">Graded</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-sky-100 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-bold text-sky-600">{TEST_TYPES.length}</p>
                <p className="text-[10px] sm:text-xs text-gray-400 uppercase tracking-wider truncate">Tests</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.35 3.836c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m8.9-4.414c.376.023.75.05 1.124.08 1.131.094 1.976 1.057 1.976 2.192V16.5A2.25 2.25 0 0118 18.75h-2.25m-7.5-10.5H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V18.75m-7.5-10.5h6.375c.621 0 1.125.504 1.125 1.125v9.375m-8.25-3l1.5 1.5 3-3.75" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-bold text-amber-600">
                  {totalMarksEntered}<span className="text-xs sm:text-sm font-normal text-gray-400">/{totalPossible}</span>
                </p>
                <p className="text-[10px] sm:text-xs text-gray-400 uppercase tracking-wider truncate">Marks</p>
              </div>
            </div>
          </div>

          <div className="col-span-3 sm:col-span-1 bg-white rounded-xl sm:rounded-2xl p-3 sm:p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-bold text-purple-600">{attendanceSummary.totalDates}</p>
                <p className="text-[10px] sm:text-xs text-gray-400 uppercase tracking-wider truncate">Classes</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs: Marks / Attendance */}
        <DashboardTabs
          marksCount={`${totalMarksEntered}/${totalPossible}`}
          attendanceCount={`${attendanceSummary.totalDates} classes`}
          marksContent={
            <div className="space-y-4 sm:space-y-6">
              {/* Test Legend */}
              <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-sm border border-gray-100">
                <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-6 gap-y-1.5 sm:gap-y-2 text-xs sm:text-sm">
                  <span className="text-gray-500 font-medium">Tests:</span>
                  <div className="flex flex-wrap gap-1.5 sm:gap-3">
                    {TEST_TYPES.map((t) => (
                      <span key={t.key} className={`px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium ${
                        t.key.startsWith("MT")
                          ? c.tag
                          : "bg-sky-50 text-sky-600"
                      }`}>
                        {t.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Marks Table */}
              <section className="bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-3 sm:px-6 py-2.5 sm:py-4 border-b border-gray-100">
                  <h2 className="font-bold text-gray-900 text-sm sm:text-lg">Student Marks</h2>
                  <p className="text-gray-400 text-[10px] sm:text-sm mt-0.5 hidden sm:block">
                    Select a test from the dropdown, enter marks (0–100), save individually or use <strong className="text-gray-600">Save All</strong>
                  </p>
                </div>

                {(!students || students.length === 0) ? (
                  <p className="text-gray-400 text-sm p-6">No students found for this subject.</p>
                ) : (
                  <BulkMarkTable students={studentList} existingMarks={marksByStudent} slug={slug} />
                )}
              </section>
            </div>
          }
          attendanceContent={
            <section className="bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-3 sm:px-6 py-2.5 sm:py-4 border-b border-gray-100">
                <h2 className="font-bold text-gray-900 text-sm sm:text-lg flex items-center gap-1.5 sm:gap-2">
                  <svg className="w-4 h-4 sm:w-5 sm:h-5 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                  </svg>
                  Attendance
                </h2>
                <p className="text-gray-400 text-[10px] sm:text-sm mt-0.5 hidden sm:block">
                  Select a date and mark <strong className="text-red-500">absent</strong> students only — rest are auto-present
                </p>
              </div>

              {(!students || students.length === 0) ? (
                <p className="text-gray-400 text-sm p-6">No students found.</p>
              ) : (
                <AttendanceTable students={studentList} slug={slug} summary={attendanceSummary} />
              )}
            </section>
          }
        />
      </div>
    </main>
  );
}
