/** Server-only helpers for the production hub (R2 storage). */
import { r2Client, getBucketName, DeleteObjectCommand } from "@/lib/r2";
import { safeFileName } from "./paths";

/** Every production file lives under its own prefix, independent of the slug. */
export function productionKey(productionId: string, fileName: string): string {
  const id = productionId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `production/${id}/${Date.now()}-${safeFileName(fileName)}`;
}

export function isProductionKey(key: unknown, productionId: string): key is string {
  return typeof key === "string" && key.startsWith(`production/${productionId}/`) && !key.includes("..");
}

/** Best-effort delete; a missing object must not block removing the DB row. */
export async function deleteR2Objects(keys: (string | null | undefined)[]) {
  await Promise.all(
    keys.filter((k): k is string => Boolean(k)).map(async (Key) => {
      try {
        await r2Client.send(new DeleteObjectCommand({ Bucket: getBucketName(), Key }));
      } catch (err) {
        console.warn("[production] R2 delete failed for", Key, err);
      }
    })
  );
}

/**
 * Delete R2 objects that no asset row points at any more. Duplicated versions
 * share files, so a key is only removed once its last row is gone.
 */
export async function deleteUnreferenced(keys: (string | null | undefined)[]) {
  const { prisma } = await import("@/lib/prisma");
  const candidates = Array.from(new Set(keys.filter((k): k is string => Boolean(k))));
  if (!candidates.length) return;
  const still = await prisma.productionAsset.findMany({
    where: { r2Key: { in: candidates } },
    select: { r2Key: true },
  });
  const used = new Set(still.map((a) => a.r2Key));
  await deleteR2Objects(candidates.filter((k) => !used.has(k)));
}
