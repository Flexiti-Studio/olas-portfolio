import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { resourceData } from "@/lib/production/resources";

export const dynamic = "force-dynamic";

type Ctx = RouteContext<"/api/production/[id]/resources/[resourceId]">;

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id, resourceId } = await ctx.params;
  try {
    const parsed = resourceData(await req.json(), false);
    if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const found = await prisma.productionResource.findFirst({ where: { id: resourceId, productionId: id } });
    if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const resource = await withPrismaRetry(() =>
      prisma.productionResource.update({ where: { id: resourceId }, data: parsed.data })
    );
    return NextResponse.json({ resource });
  } catch (err) {
    console.error("[production] update resource failed", err);
    return NextResponse.json({ error: "Failed to save resource" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id, resourceId } = await ctx.params;
  await prisma.productionResource.deleteMany({ where: { id: resourceId, productionId: id } });
  return NextResponse.json({ success: true });
}
