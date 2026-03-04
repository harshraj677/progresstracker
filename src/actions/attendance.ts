"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { ActionResponse } from "@/lib/types";
import { getAllSlugs } from "@/lib/subjects";

function revalidateAllPaths() {
  for (const slug of getAllSlugs()) {
    revalidatePath(`/${slug}/teacher/dashboard`);
  }
}

/**
 * Save attendance for a date.
 * Only absent student IDs are sent — everyone else is auto-present.
 * This creates 'absent' rows for marked students and 'present' rows for the rest.
 */
export async function saveAttendance(
  slug: string,
  date: string,
  absentStudentIds: string[]
): Promise<ActionResponse> {
  const session = await getSession();
  if (!session) return { success: false, message: "Unauthorized" };

  if (!date) return { success: false, message: "Date is required" };

  const sql = getDb();

  // Get all student IDs
  const allStudents = await sql`SELECT id FROM students ORDER BY usn ASC`;
  const allIds = (allStudents as unknown as { id: string }[]).map((s) => s.id);

  const absentSet = new Set(absentStudentIds);

  for (const studentId of allIds) {
    const status = absentSet.has(studentId) ? "absent" : "present";
    await sql`
      INSERT INTO attendance (student_id, subject_slug, date, status)
      VALUES (${studentId}, ${slug}, ${date}, ${status})
      ON CONFLICT (student_id, subject_slug, date)
      DO UPDATE SET status = ${status}
    `;
  }

  revalidateAllPaths();
  return {
    success: true,
    message: `Attendance saved for ${date}: ${absentStudentIds.length} absent, ${allIds.length - absentStudentIds.length} present`,
  };
}

/**
 * Get attendance records for a specific date and subject.
 */
export async function getAttendanceForDate(
  slug: string,
  date: string
): Promise<{ studentId: string; status: string }[]> {
  const sql = getDb();

  const rows = await sql`
    SELECT student_id, status FROM attendance
    WHERE subject_slug = ${slug} AND date = ${date}
  `;

  return (rows as unknown as { student_id: string; status: string }[]).map((r) => ({
    studentId: r.student_id,
    status: r.status,
  }));
}

/**
 * Get attendance summary for a subject (total classes, per-student counts).
 */
export async function getAttendanceSummary(
  slug: string
): Promise<{
  totalDates: number;
  perStudent: Record<string, { present: number; absent: number; total: number }>;
}> {
  const sql = getDb();

  // Get total unique dates for this subject
  const dateRows = await sql`
    SELECT DISTINCT date FROM attendance WHERE subject_slug = ${slug}
  `;
  const totalDates = dateRows.length;

  // Get per-student attendance counts
  const countRows = await sql`
    SELECT student_id, status, COUNT(*)::int as count
    FROM attendance
    WHERE subject_slug = ${slug}
    GROUP BY student_id, status
  `;

  const perStudent: Record<string, { present: number; absent: number; total: number }> = {};
  for (const row of (countRows as unknown as { student_id: string; status: string; count: number }[])) {
    if (!perStudent[row.student_id]) {
      perStudent[row.student_id] = { present: 0, absent: 0, total: 0 };
    }
    if (row.status === "present") {
      perStudent[row.student_id].present = row.count;
    } else {
      perStudent[row.student_id].absent = row.count;
    }
    perStudent[row.student_id].total = perStudent[row.student_id].present + perStudent[row.student_id].absent;
  }

  return { totalDates, perStudent };
}
