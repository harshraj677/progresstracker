"use server";

import { redirect } from "next/navigation";
import { compare } from "bcryptjs";
import { getDb } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import type { ActionResponse } from "@/lib/types";

export async function login(formData: FormData, slug: string): Promise<ActionResponse> {
  const raw = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  };

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0].message,
    };
  }

  const sql = getDb();

  const rows = await sql`
    SELECT email, name, password_hash FROM teachers WHERE email = ${parsed.data.email}
  `;

  if (rows.length === 0) {
    return { success: false, message: "Invalid email or password" };
  }

  const teacher = rows[0];
  const valid = await compare(parsed.data.password, teacher.password_hash);

  if (!valid) {
    return { success: false, message: "Invalid email or password" };
  }

  await createSession(teacher.email, teacher.name);

  redirect(`/${slug}/teacher/dashboard`);
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/");
}
