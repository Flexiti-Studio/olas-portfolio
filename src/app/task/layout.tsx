import AdminSessionPrompt from "@/components/admin/AdminSessionPrompt";

export default function TaskLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AdminSessionPrompt />
    </>
  );
}
