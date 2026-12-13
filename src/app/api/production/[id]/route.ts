import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { isStatusId, slugify } from "@/lib/production/paths";
import { deleteR2Objects } from "@/lib/production/server";

export const dynamic = "force-dynamic";

type Ctx = RouteContext<"/api/production/[id]">;

/** A content with its campaign, every stage version, its assets and its resources. */
export async function GET(_req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await ctx.params;
  const content = await withPrismaRetry(() =>
    prisma.videoProduction.findUnique({
      where: { id },
      include: {
        campaign: true,
        versions: { orderBy: { createdAt: "asc" } },
        assets: { orderBy: [{ kind: "asc" }, { order: "asc" }, { createdAt: "asc" }] },
        resources: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
      },
    })
  );
  if (!content) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ content });
}

/** Body: any of { title, description, slug, status } */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await ctx.params;
  try {
    const body = await req.json();
    const current = await prisma.videoProduction.findUnique({ where: { id } });
    if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const data: Record<string, unknown> = {};
    if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim();
    if (typeof body.description === "string") data.description = body.description;
    if (isStatusId(body.status)) data.status = body.status;
    if (typeof body.slug === "string") {
      const slug = slugify(body.slug);
      if (!slug) return NextResponse.json({ error: "Slug is empty" }, { status: 400 });
      const clash = await prisma.videoProduction.findFirst({
        where: { slug, campaignId: current.campaignId, NOT: { id } },
      });
      if (clash) return NextResponse.json({ error: `Slug "${slug}" is already used in this campaign` }, { status: 409 });
      data.slug = slug;
    }

    const content = await withPrismaRetry(() => prisma.videoProduction.update({ where: { id }, data }));
    return NextResponse.json({ content });
  } catch (err) {
    console.error("[production] update content failed", err);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}

/** Delete the content, its versions, assets, resources and uploaded files. */
export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await ctx.params;
  const assets = await prisma.productionAsset.findMany({ where: { productionId: id }, select: { r2Key: true } });
  await prisma.videoProduction.delete({ where: { id } }).catch(() => null);
  await deleteR2Objects(Array.from(new Set(assets.map((a) => a.r2Key))));
  return NextResponse.json({ success: true });
}
