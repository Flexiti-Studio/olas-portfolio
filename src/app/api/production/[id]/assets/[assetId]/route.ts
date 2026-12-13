import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { isAssetKind, normalizeAssetPath } from "@/lib/production/paths";
import { deleteUnreferenced, isProductionKey } from "@/lib/production/server";

export const dynamic = "force-dynamic";

type Ctx = RouteContext<"/api/production/[id]/assets/[assetId]">;

/**
 * Edit an asset: label, path, kind, code, licence, or attach a file/link
 * (fills a slot or replaces the current file; the old R2 object is removed).
 */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id, assetId } = await ctx.params;
  try {
    const body = await req.json();
    const asset = await prisma.productionAsset.findFirst({ where: { id: assetId, productionId: id } });
    if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const data: Record<string, unknown> = {};
    if (typeof body.label === "string" && body.label.trim()) data.label = body.label.trim().slice(0, 300);
    if (typeof body.licence === "string") data.licence = body.licence || null;
    if (typeof body.code === "string") data.code = body.code.trim().toUpperCase() || null;
    if (isAssetKind(body.kind)) data.kind = body.kind;
    if (typeof body.path === "string") {
      const p = normalizeAssetPath(body.path);
      if (!p) return NextResponse.json({ error: "Path is empty" }, { status: 400 });
      data.path = p;
    }

    let oldKey: string | null = null;
    if (body.r2Key !== undefined) {
      if (!isProductionKey(body.r2Key, id)) return NextResponse.json({ error: "Bad upload key" }, { status: 400 });
      oldKey = asset.r2Key !== body.r2Key ? asset.r2Key : null;
      Object.assign(data, {
        source: "upload",
        r2Key: body.r2Key,
        url: null,
        fileName: String(body.fileName || body.r2Key.split("/").pop()),
        mimeType: body.mimeType ? String(body.mimeType) : null,
        size: Number.isFinite(body.size) ? Math.round(body.size) : null,
      });
    } else if (typeof body.url === "string") {
      try {
        const u = new URL(body.url);
        if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
      } catch {
        return NextResponse.json({ error: "Link must be an http(s) URL" }, { status: 400 });
      }
      oldKey = asset.r2Key;
      Object.assign(data, { source: "link", url: body.url, r2Key: null, mimeType: null, size: null });
    }

    const updated = await withPrismaRetry(() => prisma.productionAsset.update({ where: { id: assetId }, data }));
    if (oldKey) await deleteUnreferenced([oldKey]);
    return NextResponse.json({ asset: updated });
  } catch (err) {
    console.error("[production] update asset failed", err);
    return NextResponse.json({ error: "Failed to update asset" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id, assetId } = await ctx.params;
  const asset = await prisma.productionAsset.findFirst({ where: { id: assetId, productionId: id } });
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.productionAsset.delete({ where: { id: assetId } });
  await deleteUnreferenced([asset.r2Key]);
  return NextResponse.json({ success: true });
}
