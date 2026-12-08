"use client";

import React, { useState, useEffect } from "react";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { AdminGuard } from "@/components/lab/AdminGuard";
import RoutineView from "@/components/admin/routine/RoutineView";

export default function AdminRoutinePage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <AdminGuard>
      <div className="bg-zinc-950 text-white min-h-screen relative overflow-x-hidden">
        <AdminSidebar
          activeTab="routine"
          isSidebarOpen={isSidebarOpen}
          setIsSidebarOpen={setIsSidebarOpen}
        />

        <main
          className={`min-h-screen p-3 sm:p-5 md:p-8 transition-all duration-300 ease-in-out ${
            isSidebarOpen ? "md:ml-64" : "md:ml-20"
          }`}
        >
          <div className="max-w-7xl mx-auto pt-12 md:pt-0">
            <RoutineView />
          </div>
        </main>
      </div>
    </AdminGuard>
  );
}

