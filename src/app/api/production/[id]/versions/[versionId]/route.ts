import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import type { Prisma } from "@prisma/client";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { deleteUnreferenced } from "@/lib/production/server";

export const dynamic = "force-dynamic";

type Ctx = RouteContext<"/api/production/[id]/versions/[versionId]">;

/**
 * Body: any of { name, data, isCurrent: true }.
 * `data` is shallow-merged, so the client can save one field at a time.
 */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id, versionId } = await ctx.params;
  try {
    const body = await req.json();
    const version = await prisma.stageVersion.findFirst({ where: { id: versionId, productionId: id } });
    if (!version) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const data: Prisma.StageVersionUpdateInput = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim().slice(0, 80);
    if (body.data && typeof body.data === "object" && !Array.isArray(body.data)) {
      data.data = { ...((version.data ?? {}) as Record<string, unknown>), ...body.data } as Prisma.InputJsonValue;
    }

    const updated = await withPrismaRetry(() =>
      prisma.$transaction(async (tx) => {
        if (body.isCurrent === true) {
          await tx.stageVersion.updateMany({
            where: { productionId: id, stage: version.stage },
            data: { isCurrent: false },
          });
          data.isCurrent = true;
        }
        return tx.stageVersion.update({ where: { id: versionId }, data });
      })
    );
    await prisma.videoProduction.update({ where: { id }, data: { updatedAt: new Date() } });
    return NextResponse.json({ version: updated });
  } catch (err) {
    console.error("[production] update version failed", err);
    return NextResponse.json({ error: "Failed to save version" }, { status: 500 });
  }
}

/** Delete a version and its assets. If it was current, the newest remaining one becomes current. */
export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id, versionId } = await ctx.params;
  const version = await prisma.stageVersion.findFirst({
    where: { id: versionId, productionId: id },
    include: { assets: { select: { r2Key: true } } },
  });
  if (!version) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.stageVersion.delete({ where: { id: versionId } });
  if (version.isCurrent) {
    const next = await prisma.stageVersion.findFirst({
      where: { productionId: id, stage: version.stage },
      orderBy: { createdAt: "desc" },
    });
    if (next) await prisma.stageVersion.update({ where: { id: next.id }, data: { isCurrent: true } });
  }
  await deleteUnreferenced(version.assets.map((a) => a.r2Key));
  return NextResponse.json({ success: true });
}
