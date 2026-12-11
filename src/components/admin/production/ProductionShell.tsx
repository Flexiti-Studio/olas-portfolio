"use client";

import React, { useEffect, useState } from "react";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { AdminGuard } from "@/components/lab/AdminGuard";

/** Admin chrome (guard + sidebar) shared by the production pages, same as /admin/routine. */
export default function ProductionShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    const onResize = () => window.innerWidth < 1024 && setIsSidebarOpen(false);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <AdminGuard>
      <div className="bg-zinc-950 text-white min-h-screen relative overflow-x-hidden">
        <AdminSidebar activeTab="production" isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen} />
        <main
          className={`min-h-screen p-3 sm:p-5 md:p-8 transition-all duration-300 ease-in-out ${
            isSidebarOpen ? "md:ml-64" : "md:ml-20"
          }`}
        >
          <div className={`${wide ? "max-w-[1400px]" : "max-w-6xl"} mx-auto pt-12 md:pt-0`}>{children}</div>
        </main>
      </div>
    </AdminGuard>
  );
}
