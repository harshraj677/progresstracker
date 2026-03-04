/**
 * Add attendance table to Neon DB
 * Usage: node scripts/add-attendance-table.mjs
 */
import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

// Load .env.local
config({ path: ".env.local" });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("ERROR: DATABASE_URL not set. Create a .env.local file with your database URL.");
  process.exit(1);
}

const sql = neon(DATABASE_URL);

async function run() {
  console.log("Creating attendance table...");

  await sql`
    CREATE TABLE IF NOT EXISTS attendance (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      subject_slug TEXT NOT NULL,
      date DATE NOT NULL,
      status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent')),
      created_at TIMESTAMPTZ DEFAULT now(),
      UNIQUE (student_id, subject_slug, date)
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_attendance_slug ON attendance(subject_slug)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_attendance_slug_date ON attendance(subject_slug, date)`;

  console.log("✓ Attendance table created successfully!");

  const count = await sql`SELECT COUNT(*) as count FROM attendance`;
  console.log(`  Rows: ${count[0].count}`);
}

run().catch(console.error);
