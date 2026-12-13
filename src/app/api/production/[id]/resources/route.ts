import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { resourceData } from "@/lib/production/resources";

export const dynamic = "force-dynamic";

/** Add a source the content relies on. Body: { title, kind?, url?, author?, published?, claims?, section?, status?, notes? } */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/production/[id]/resources">) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await ctx.params;
  try {
    const body = await req.json();
    const parsed = resourceData(body, true);
    if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const exists = await prisma.videoProduction.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const order = await prisma.productionResource.count({ where: { productionId: id } });
    const resource = await withPrismaRetry(() =>
      prisma.productionResource.create({ data: { ...parsed.data, title: parsed.data.title!, productionId: id, order } })
    );
    return NextResponse.json({ resource }, { status: 201 });
  } catch (err) {
    console.error("[production] add resource failed", err);
    return NextResponse.json({ error: "Failed to add resource" }, { status: 500 });
  }
}
