import { notFound } from "next/navigation";
import { getSubjectBySlug } from "@/lib/subjects";
import UsnLookupForm from "@/components/usn-lookup-form";
import Link from "next/link";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function StudentPage({ params }: PageProps) {
  const { slug } = await params;
  const subject = getSubjectBySlug(slug);
  if (!subject) notFound();

  const colorMap = {
    blue: { bg1: "bg-sky-50", bg2: "bg-blue-50", link: "text-blue-600 hover:text-blue-800", gradient: "bg-gradient-to-br from-blue-600 to-sky-500 shadow-blue-500/25" },
    emerald: { bg1: "bg-emerald-50", bg2: "bg-teal-50", link: "text-emerald-600 hover:text-emerald-800", gradient: "bg-gradient-to-br from-emerald-600 to-teal-500 shadow-emerald-500/25" },
    sky: { bg1: "bg-sky-50", bg2: "bg-sky-50", link: "text-sky-600 hover:text-sky-800", gradient: "bg-gradient-to-br from-sky-600 to-cyan-500 shadow-sky-500/25" },
  };
  const c = colorMap[subject.color];

  return (
    <main className="min-h-screen bg-white flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Background decorations */}
      <div className={`absolute top-0 left-0 w-[600px] h-[600px] ${c.bg1} rounded-full -translate-y-1/2 -translate-x-1/3`} />
      <div className={`absolute bottom-0 right-0 w-[400px] h-[400px] ${c.bg2} rounded-full translate-y-1/2 translate-x-1/3`} />

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white rounded-2xl shadow-xl shadow-gray-200/60 border border-gray-100 p-6 sm:p-8">
          <Link
            href="/"
            className={`text-sm ${c.link} mb-6 inline-flex items-center gap-1 transition-colors`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            Back to Home
          </Link>

          <div className="text-center mb-8">
            <div className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl ${c.gradient} mb-4 shadow-lg`}>
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Check Your Marks</h1>
            <p className="text-gray-500 text-sm mt-1">{subject.name} ({subject.code})</p>
            <p className="text-gray-400 text-xs mt-0.5">Enter your USN to view your results</p>
          </div>

          <UsnLookupForm slug={slug} color={subject.color} />
        </div>
      </div>
    </main>
  );
}
