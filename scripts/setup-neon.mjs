/**
 * Setup Neon Database (Normalized): tables, teachers, students
 * Students are stored ONCE (66 rows). Marks reference subject_slug + test_key.
 * Usage: node scripts/setup-neon.mjs
 */

import { neon } from "@neondatabase/serverless";
import { hash } from "bcryptjs";
import { config } from "dotenv";

// Load .env.local
config({ path: ".env.local" });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("ERROR: DATABASE_URL not set. Create a .env.local file with your database URL.");
  process.exit(1);
}

const sql = neon(DATABASE_URL);

// ==================== STUDENTS DATA (66 unique students) ====================
const STUDENTS = [
  { usn: "4PM23CS001", name: "ADARSH UMESH HEGDE" },
  { usn: "4PM23CS002", name: "ADITYA KUMAR" },
  { usn: "4PM23CS003", name: "AHMED SHAREEF" },
  { usn: "4PM23CS004", name: "AISHWARYA K R" },
  { usn: "4PM23CS005", name: "AISHWARYALAXMI" },
  { usn: "4PM23CS006", name: "AKASH" },
  { usn: "4PM23CS007", name: "ALOK HAVANAGI" },
  { usn: "4PM23CS008", name: "AMRUTHA R H" },
  { usn: "4PM23CS009", name: "ANAND HOLI" },
  { usn: "4PM23CS010", name: "ANANYA K JOIS" },
  { usn: "4PM23CS011", name: "ANISH M" },
  { usn: "4PM23CS012", name: "ANKITHA B" },
  { usn: "4PM23CS013", name: "ANKITHA C" },
  { usn: "4PM23CS014", name: "ANKITHA N B" },
  { usn: "4PM23CS015", name: "ANUSHA H M" },
  { usn: "4PM23CS016", name: "B M BHARATH KUMAR" },
  { usn: "4PM23CS017", name: "BHARGAVI S R" },
  { usn: "4PM23CS018", name: "BHAVYA G S" },
  { usn: "4PM23CS019", name: "CHANDANA B" },
  { usn: "4PM23CS020", name: "CHANDRAPPA IRAPPA BANNIHATTI" },
  { usn: "4PM23CS021", name: "CHETAN R J" },
  { usn: "4PM23CS022", name: "CHETAN SATYEPPA MAGADUM" },
  { usn: "4PM23C0S23", name: "CHINMAY S R" },
  { usn: "4PM23CS024", name: "D R VIJAY" },
  { usn: "4PM23CS025", name: "DASARI KEERTHAN DATTA" },
  { usn: "4PM23CS026", name: "DEEKSHA J R" },
  { usn: "4PM23CS027", name: "DHANYA P TIMALAPUR" },
  { usn: "4PM23CS028", name: "DHRUVA PATEL H" },
  { usn: "4PM23CS029", name: "DIVYA S K" },
  { usn: "4PM23CS030", name: "DUTHI S M" },
  { usn: "4PM23CS031", name: "G VARUN RAJU" },
  { usn: "4PM23CS032", name: "GAGAN R BANGER" },
  { usn: "4PM23CS033", name: "GAGANA J" },
  { usn: "4PM23CS034", name: "GORAKATI CHAITANYA REDDY" },
  { usn: "4PM23CS035", name: "GOWTHAM K" },
  { usn: "4PM23CS036", name: "H GANESH" },
  { usn: "4PM23CS037", name: "H N SPANDAN GOWDA" },
  { usn: "4PM23CS038", name: "HARSHA D P" },
  { usn: "4PM23CS039", name: "HARSHITHA B R" },
  { usn: "4PM23CS042", name: "IMRAN BAIG" },
  { usn: "4PM23CS043", name: "JAYASURYA V" },
  { usn: "4PM23CS044", name: "JEEVANA KRISHNAMOORTI NAIK" },
  { usn: "4PM23CS045", name: "JYOTI ASHOK HINDI" },
  { usn: "4PM23CS046", name: "K C ASHWINI" },
  { usn: "4PM23CS047", name: "K N NANDITHA" },
  { usn: "4PM23CS048", name: "KAVANA A" },
  { usn: "4PM23CS049", name: "KONA VENKATA SRUJANA SREE" },
  { usn: "4PM23CS050", name: "LAVANYA J" },
  { usn: "4PM23CS051", name: "LIKHITH GOWDA K N" },
  { usn: "4PM23CS052", name: "LINGANAGOUDA SHADAKSHARAGOUDA PATIL" },
  { usn: "4PM23CS053", name: "M C BINDU RANI" },
  { usn: "4PM23CS054", name: "MAHANTESHA U" },
  { usn: "4PM23CS055", name: "MAHERA MUSKAN" },
  { usn: "4PM23CS056", name: "MANASA M P" },
  { usn: "4PM23CS057", name: "MANASA N C" },
  { usn: "4PM23CS058", name: "MANDARA G N" },
  { usn: "4PM23CS059", name: "MANSI H J" },
  { usn: "4PM23CS061", name: "MD ZULKERNAIN KHAN" },
  { usn: "4PM23CS062", name: "MOHAMMED MAAZ F" },
  { usn: "4PM23CS063", name: "MOHAMMED SAIF KATTIMANI" },
  { usn: "4PM23CS064", name: "MUBARAK KHAN" },
  { usn: "4PM23CS065", name: "NANDAN S P" },
  { usn: "4PM23CS066", name: "NANDINI HOSAMANI" },
  { usn: "4PM24CS400", name: "A R VAISHNAVI" },
  { usn: "4PM24CS401", name: "BHUVAN S" },
  { usn: "4PM24CS402", name: "CHETHAN K C" },
];

const TEACHERS = [
  { email: "vinutha@pestrust.edu.in", name: "Ms. Vinutha H M" },
  { email: "shivanand@pestrust.edu.in", name: "Mr. Shivanand C. Maradi" },
  { email: "sanketh@pestrust.edu.in", name: "Mr. Sanketh Gujjar U" },
];

async function run() {
  console.log("==========================================");
  console.log("  Neon Database Setup (Normalized)");
  console.log("==========================================\n");

  // Step 1: Drop old tables (clean slate)
  console.log("Step 1: Dropping old tables...");
  await sql`DROP TABLE IF EXISTS marks CASCADE`;
  await sql`DROP TABLE IF EXISTS attendance CASCADE`;
  await sql`DROP TABLE IF EXISTS students CASCADE`;
  await sql`DROP TABLE IF EXISTS teachers CASCADE`;
  console.log("  ✓ Old tables dropped\n");

  // Step 2: Create normalized tables
  console.log("Step 2: Creating tables...");
  await sql`
    CREATE TABLE teachers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE students (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      usn TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE marks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      subject_slug TEXT NOT NULL,
      test_key TEXT NOT NULL,
      marks INTEGER NOT NULL CHECK (marks >= 0 AND marks <= 100),
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now(),
      UNIQUE (student_id, subject_slug, test_key)
    )
  `;

  await sql`
    CREATE TABLE attendance (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      subject_slug TEXT NOT NULL,
      date DATE NOT NULL,
      status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent')),
      created_at TIMESTAMPTZ DEFAULT now(),
      UNIQUE (student_id, subject_slug, date)
    )
  `;

  // Indexes
  await sql`CREATE INDEX idx_students_usn ON students(usn)`;
  await sql`CREATE INDEX idx_marks_student ON marks(student_id)`;
  await sql`CREATE INDEX idx_marks_slug ON marks(subject_slug)`;
  await sql`CREATE INDEX idx_marks_student_slug ON marks(student_id, subject_slug)`;
  await sql`CREATE INDEX idx_attendance_student ON attendance(student_id)`;
  await sql`CREATE INDEX idx_attendance_slug ON attendance(subject_slug)`;
  await sql`CREATE INDEX idx_attendance_date ON attendance(date)`;
  await sql`CREATE INDEX idx_attendance_slug_date ON attendance(subject_slug, date)`;

  console.log("  ✓ Tables created\n");

  // Step 3: Seed teachers
  console.log("Step 3: Creating teacher accounts...");
  const passwordHash = await hash("Teacher@123", 10);

  for (const teacher of TEACHERS) {
    await sql`
      INSERT INTO teachers (email, name, password_hash)
      VALUES (${teacher.email}, ${teacher.name}, ${passwordHash})
    `;
    console.log(`  ✓ ${teacher.email} (${teacher.name})`);
  }

  // Step 4: Seed students ONCE (66 unique rows)
  console.log("\nStep 4: Seeding students (66 unique)...");
  let count = 0;
  for (const s of STUDENTS) {
    await sql`
      INSERT INTO students (usn, name) VALUES (${s.usn}, ${s.name})
      ON CONFLICT (usn) DO NOTHING
    `;
    count++;
  }
  console.log(`  ✓ ${count} students inserted\n`);

  // Summary
  const studentCount = await sql`SELECT COUNT(*) as count FROM students`;
  const teacherCount = await sql`SELECT COUNT(*) as count FROM teachers`;

  console.log("==========================================");
  console.log("  Setup Complete!");
  console.log("==========================================");
  console.log(`  Students: ${studentCount[0].count} (shared across all subjects)`);
  console.log(`  Teachers: ${teacherCount[0].count}`);
  console.log("\nTeacher credentials (all password: Teacher@123):");
  for (const t of TEACHERS) {
    console.log(`  ${t.email} — ${t.name}`);
  }
  console.log("\nStart app: npm run dev");
  console.log("ML:  http://localhost:3000/machine-learning/teacher/login");
  console.log("BT:  http://localhost:3000/blockchain-technology/teacher/login");
  console.log("CC:  http://localhost:3000/cloud-computing/teacher/login");
}

run().catch(console.error);
