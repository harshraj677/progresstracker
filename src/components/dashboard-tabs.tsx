"use client";

import { useState, type ReactNode } from "react";

interface DashboardTabsProps {
  marksContent: ReactNode;
  attendanceContent: ReactNode;
  marksCount: string;
  attendanceCount: string;
}

export default function DashboardTabs({
  marksContent,
  attendanceContent,
  marksCount,
  attendanceCount,
}: DashboardTabsProps) {
  const [activeTab, setActiveTab] = useState<"marks" | "attendance">("marks");

  return (
    <div className="space-y-3 sm:space-y-6">
      {/* Tab Switcher */}
      <div className="bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 p-1 sm:p-1.5 flex gap-1 sm:gap-1.5">
        <button
          onClick={() => setActiveTab("marks")}
          className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-5 py-2.5 sm:py-3.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === "marks"
              ? "bg-blue-600 text-white shadow-lg shadow-blue-200/50"
              : "bg-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-700"
          }`}
        >
          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
          Marks
          <span className={`hidden sm:inline text-xs px-2 py-0.5 rounded-full ${
            activeTab === "marks" ? "bg-white/20" : "bg-gray-100 text-gray-400"
          }`}>
            {marksCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("attendance")}
          className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-5 py-2.5 sm:py-3.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === "attendance"
              ? "bg-purple-600 text-white shadow-lg shadow-purple-200/50"
              : "bg-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-700"
          }`}
        >
          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
          </svg>
          Attendance
          <span className={`hidden sm:inline text-xs px-2 py-0.5 rounded-full ${
            activeTab === "attendance" ? "bg-white/20" : "bg-gray-100 text-gray-400"
          }`}>
            {attendanceCount}
          </span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "marks" ? marksContent : attendanceContent}
    </div>
  );
}
