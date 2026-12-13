/** Browser side of /api/admin/session. Resolves to an error message, or null on success. */
export async function loginAdmin(code: string): Promise<string | null> {
  try {
    const res = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    if (res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.error || "Login failed. Please try again.";
  } catch {
    return "Could not reach the server. Please try again.";
  }
}

export function logoutAdmin() {
  return fetch("/api/admin/session", { method: "DELETE", keepalive: true }).catch(() => undefined);
}
