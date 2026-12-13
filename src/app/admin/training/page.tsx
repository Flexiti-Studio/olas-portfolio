"use client";

import { useEffect, useState } from "react";
import AdminSidebar from "@/components/admin/AdminSidebar";
import TrainingView from "@/components/admin/training/TrainingView";

// No AdminGuard here: the API checks the login, and TrainingView asks for the passcode if needed.
export default function AdminTrainingPage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) setIsSidebarOpen(false);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <div className="bg-zinc-950 text-white min-h-screen relative overflow-x-hidden">
      <AdminSidebar activeTab="training" isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen} />
      <main
        className={`min-h-screen p-3 sm:p-5 md:p-8 transition-all duration-300 ease-in-out ${
          isSidebarOpen ? "md:ml-64" : "md:ml-20"
        }`}
      >
        <div className="max-w-4xl mx-auto pt-12 md:pt-0">
          <TrainingView />
        </div>
      </main>
    </div>
  );
}
