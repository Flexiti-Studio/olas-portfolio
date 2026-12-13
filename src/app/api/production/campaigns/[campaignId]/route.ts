import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { deleteR2Objects } from "@/lib/production/server";

export const dynamic = "force-dynamic";

type Ctx = RouteContext<"/api/production/campaigns/[campaignId]">;

export async function GET(_req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { campaignId } = await ctx.params;
  const campaign = await withPrismaRetry(() =>
    prisma.productionCampaign.findUnique({
      where: { id: campaignId },
      include: {
        contents: {
          orderBy: { updatedAt: "desc" },
          include: {
            _count: { select: { assets: true, resources: true } },
            assets: { where: { source: "slot" }, select: { id: true } },
          },
        },
      },
    })
  );
  if (!campaign) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const contents = campaign.contents.map(({ assets, _count, ...c }) => ({
    ...c,
    assetCount: _count.assets,
    resourceCount: _count.resources,
    missingCount: assets.length,
  }));
  return NextResponse.json({ campaign: { ...campaign, contents } });
}

/** Body: any of { name, description, sectionTemplate: string[], wordsPerMinute } */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { campaignId } = await ctx.params;
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
    if (typeof body.description === "string") data.description = body.description;
    if (Array.isArray(body.sectionTemplate)) {
      data.sectionTemplate = body.sectionTemplate.map(String).map((s: string) => s.trim()).filter(Boolean);
    }
    if (Number.isFinite(body.wordsPerMinute) && body.wordsPerMinute > 0) data.wordsPerMinute = Math.round(body.wordsPerMinute);
    const campaign = await withPrismaRetry(() => prisma.productionCampaign.update({ where: { id: campaignId }, data }));
    return NextResponse.json({ campaign });
  } catch (err) {
    console.error("[production] update campaign failed", err);
    return NextResponse.json({ error: "Failed to save campaign" }, { status: 500 });
  }
}

/** Delete the campaign, every content in it and all their uploaded files. */
export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { campaignId } = await ctx.params;
  let assets: { r2Key: string | null }[];
  try {
    assets = await prisma.productionAsset.findMany({
      where: { production: { campaignId } },
      select: { r2Key: true },
    });
    // The files go only after this succeeds, so a failed delete never leaves a campaign without its files.
    await prisma.productionCampaign.delete({ where: { id: campaignId } });
  } catch (err) {
    console.error("[production] delete campaign failed", err);
    return NextResponse.json({ error: "Failed to delete campaign" }, { status: 500 });
  }
  await deleteR2Objects(Array.from(new Set(assets.map((a) => a.r2Key))));
  return NextResponse.json({ success: true });
}
