// Multi-subject configuration
// Each subject has its own teacher, student pool, and URL slug

export interface SubjectConfig {
  slug: string;
  name: string;
  code: string;
  teacherName: string;
  teacherEmail: string;
  icon: "brain" | "link" | "cloud"; // for UI rendering
  color: "blue" | "emerald" | "sky"; // theme color per subject
  description: string;
}

export const SUBJECTS: SubjectConfig[] = [
  {
    slug: "machine-learning",
    name: "Machine Learning",
    code: "BCS602",
    teacherName: "Ms. Vinutha H M",
    teacherEmail: "vinutha@pestrust.edu.in",
    icon: "brain",
    color: "blue",
    description: "Module Tests & Internal Assessments for Machine Learning",
  },
  {
    slug: "blockchain-technology",
    name: "Blockchain Technology",
    code: "BCS613A",
    teacherName: "Mr. Shivanand C. Maradi",
    teacherEmail: "shivanand@pestrust.edu.in",
    icon: "link",
    color: "emerald",
    description: "Module Tests & Internal Assessments for Blockchain Technology",
  },
  {
    slug: "cloud-computing",
    name: "Cloud Computing",
    code: "BCS601",
    teacherName: "Mr. Sanketh Gujjar U",
    teacherEmail: "sanketh@pestrust.edu.in",
    icon: "cloud",
    color: "sky",
    description: "Module Tests & Internal Assessments for Cloud Computing",
  },
];

export function getSubjectBySlug(slug: string): SubjectConfig | undefined {
  return SUBJECTS.find((s) => s.slug === slug);
}

export function getSubjectByTeacherEmail(email: string): SubjectConfig | undefined {
  return SUBJECTS.find((s) => s.teacherEmail === email);
}

export function getAllSlugs(): string[] {
  return SUBJECTS.map((s) => s.slug);
}
