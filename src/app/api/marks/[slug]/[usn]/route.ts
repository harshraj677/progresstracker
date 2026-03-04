import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; usn: string }> }
) {
  const { slug, usn } = await params;

  if (!usn || usn.length < 3) {
    return NextResponse.json(
      { error: "Invalid USN" },
      { status: 400 }
    );
  }

  const sql = getDb();

  // Find student by USN (students are globally unique now)
  const students = await sql`
    SELECT id, usn, name FROM students
    WHERE usn = ${usn.toUpperCase()}
    LIMIT 1
  `;

  if (students.length === 0) {
    return NextResponse.json(
      { error: "No student found with this USN" },
      { status: 404 }
    );
  }

  const student = students[0];

  // Get marks for this student + subject
  const marks = await sql`
    SELECT id, test_key, marks, updated_at FROM marks
    WHERE student_id = ${student.id} AND subject_slug = ${slug}
    ORDER BY test_key ASC
  `;

  // Compute class rank for each test — among all students
  const studentMarks = marks || [];
  const testKeys = studentMarks.map((m) => m.test_key);

  const ranks: Record<string, { rank: number; total: number }> = {};

  if (testKeys.length > 0) {
    // Get all student IDs
    const allStudents = await sql`SELECT id FROM students`;
    const allStudentIds = allStudents.map((s) => s.id);

    if (allStudentIds.length > 0) {
      // Fetch all marks for these tests in this subject
      const allMarks = await sql`
        SELECT student_id, test_key, marks FROM marks
        WHERE subject_slug = ${slug}
        AND test_key = ANY(${testKeys})
        AND student_id = ANY(${allStudentIds})
      `;

      if (allMarks) {
        // Group marks by test
        const byTest: Record<string, number[]> = {};
        for (const m of allMarks) {
          if (!byTest[m.test_key]) byTest[m.test_key] = [];
          byTest[m.test_key].push(m.marks);
        }

        // Calculate rank for each test
        for (const sm of studentMarks) {
          const scores = byTest[sm.test_key] || [];
          scores.sort((a: number, b: number) => b - a);
          const rank = scores.indexOf(sm.marks) + 1;
          ranks[sm.test_key] = { rank, total: scores.length };
        }
      }
    }
  }

  // Compute overall average rank
  const rankValues = Object.values(ranks);
  const avgRank = rankValues.length > 0
    ? Math.round(rankValues.reduce((sum, r) => sum + r.rank, 0) / rankValues.length)
    : null;
  const avgTotal = rankValues.length > 0
    ? Math.round(rankValues.reduce((sum, r) => sum + r.total, 0) / rankValues.length)
    : null;

  // Fetch attendance for this student + subject
  const attendanceRows = await sql`
    SELECT date, status FROM attendance
    WHERE student_id = ${student.id} AND subject_slug = ${slug}
    ORDER BY date ASC
  `;

  const attendance = (attendanceRows as unknown as { date: string; status: string }[]).map((r) => ({
    date: r.date,
    status: r.status,
  }));

  const totalClasses = attendance.length;
  const presentCount = attendance.filter((a) => a.status === "present").length;
  const absentCount = totalClasses - presentCount;
  const attendancePercent = totalClasses > 0 ? Math.round((presentCount / totalClasses) * 100) : null;

  return NextResponse.json({
    student: {
      usn: student.usn,
      name: student.name,
    },
    marks: studentMarks,
    ranks,
    overallRank: avgRank !== null ? { rank: avgRank, total: avgTotal } : null,
    attendance: {
      records: attendance,
      totalClasses,
      presentCount,
      absentCount,
      percent: attendancePercent,
    },
  });
}
