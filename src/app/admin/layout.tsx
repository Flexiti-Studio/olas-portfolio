import AdminSessionPrompt from "@/components/admin/AdminSessionPrompt";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AdminSessionPrompt />
    </>
  );
}
