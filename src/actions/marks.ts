"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { studentSchema, markSchema } from "@/lib/validators";
import type { ActionResponse } from "@/lib/types";
import { getAllSlugs } from "@/lib/subjects";

function revalidateAllPaths() {
  for (const slug of getAllSlugs()) {
    revalidatePath(`/${slug}/teacher/dashboard`);
    revalidatePath(`/${slug}/student`);
  }
}

// ---------- STUDENT ACTIONS ----------

export async function addStudent(formData: FormData): Promise<ActionResponse> {
  const raw = {
    usn: formData.get("usn") as string,
    name: formData.get("name") as string,
  };

  const parsed = studentSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0].message };
  }

  const session = await getSession();
  if (!session) {
    return { success: false, message: "Unauthorized" };
  }

  const sql = getDb();

  // Check if USN already exists (globally unique now)
  const existing = await sql`
    SELECT id FROM students WHERE usn = ${parsed.data.usn}
  `;

  if (existing.length > 0) {
    return { success: false, message: "A student with this USN already exists" };
  }

  await sql`
    INSERT INTO students (usn, name) VALUES (${parsed.data.usn}, ${parsed.data.name})
  `;

  revalidateAllPaths();
  return { success: true, message: "Student added successfully" };
}

export async function deleteStudent(studentId: string): Promise<ActionResponse> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "Unauthorized" };
  }

  const sql = getDb();
  await sql`DELETE FROM students WHERE id = ${studentId}`;

  revalidateAllPaths();
  return { success: true, message: "Student deleted successfully" };
}

// ---------- MARK ACTIONS ----------

export async function addOrUpdateMark(formData: FormData, slug: string): Promise<ActionResponse> {
  const raw = {
    student_id: formData.get("student_id") as string,
    subject: (formData.get("subject") as string) || "MT1",
    marks: Number(formData.get("marks")),
  };

  const parsed = markSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0].message };
  }

  const session = await getSession();
  if (!session) {
    return { success: false, message: "Unauthorized" };
  }

  const sql = getDb();

  await sql`
    INSERT INTO marks (student_id, subject_slug, test_key, marks)
    VALUES (${parsed.data.student_id}, ${slug}, ${parsed.data.subject}, ${parsed.data.marks})
    ON CONFLICT (student_id, subject_slug, test_key)
    DO UPDATE SET marks = ${parsed.data.marks}, updated_at = now()
  `;

  revalidateAllPaths();
  return { success: true, message: "Marks saved successfully" };
}

// ---------- SINGLE MARK SAVE (for individual cell) ----------

export async function saveSingleMark(
  studentId: string,
  slug: string,
  testKey: string,
  marks: number
): Promise<ActionResponse> {
  const session = await getSession();
  if (!session) return { success: false, message: "Unauthorized" };

  if (marks < 0 || marks > 100 || isNaN(marks)) {
    return { success: false, message: "Marks must be 0–100" };
  }

  const sql = getDb();

  await sql`
    INSERT INTO marks (student_id, subject_slug, test_key, marks)
    VALUES (${studentId}, ${slug}, ${testKey}, ${marks})
    ON CONFLICT (student_id, subject_slug, test_key)
    DO UPDATE SET marks = ${marks}, updated_at = now()
  `;

  revalidateAllPaths();
  return { success: true, message: "Saved" };
}

// ---------- DELETE SINGLE MARK ----------

export async function deleteSingleMark(
  studentId: string,
  slug: string,
  testKey: string
): Promise<ActionResponse> {
  const session = await getSession();
  if (!session) return { success: false, message: "Unauthorized" };

  const sql = getDb();
  await sql`DELETE FROM marks WHERE student_id = ${studentId} AND subject_slug = ${slug} AND test_key = ${testKey}`;

  revalidateAllPaths();
  return { success: true, message: "Mark deleted" };
}

// ---------- BULK MARK SAVE ----------

export async function bulkSaveMarks(
  slug: string,
  entries: { student_id: string; test_key: string; marks: number }[]
): Promise<ActionResponse> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "Unauthorized" };
  }

  if (!entries.length) {
    return { success: false, message: "No marks to save" };
  }

  const sql = getDb();
  let saved = 0;

  for (const entry of entries) {
    if (entry.marks < 0 || entry.marks > 100 || isNaN(entry.marks)) continue;

    await sql`
      INSERT INTO marks (student_id, subject_slug, test_key, marks)
      VALUES (${entry.student_id}, ${slug}, ${entry.test_key}, ${entry.marks})
      ON CONFLICT (student_id, subject_slug, test_key)
      DO UPDATE SET marks = ${entry.marks}, updated_at = now()
    `;
    saved++;
  }

  revalidateAllPaths();
  return { success: true, message: `Saved ${saved} mark${saved !== 1 ? "s" : ""} successfully` };
}
