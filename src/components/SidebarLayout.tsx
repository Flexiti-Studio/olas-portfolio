import React from 'react';
import { Sidebar } from './Sidebar';
import AdminSessionPrompt from './admin/AdminSessionPrompt';

export function SidebarLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-black">
      <Sidebar />
      <div className="flex-1 overflow-x-hidden">
        {children}
      </div>
      <AdminSessionPrompt />
    </div>
  );
}
