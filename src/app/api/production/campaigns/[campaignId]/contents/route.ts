import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { newSectionId, slugify } from "@/lib/production/paths";

export const dynamic = "force-dynamic";

/**
 * Create a content (one video) in a campaign. Body: { title, description?, slug? }.
 * It starts with an Idea v1 and a Scripting v1 whose sections come from the
 * campaign's template.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/production/campaigns/[campaignId]/contents">) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { campaignId } = await ctx.params;
  try {
    const body = await req.json();
    const title = String(body?.title ?? "").trim();
    if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });

    const campaign = await prisma.productionCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });

    const base = slugify(String(body?.slug || title)) || "video";
    let slug = base;
    for (let i = 2; await prisma.videoProduction.findFirst({ where: { campaignId, slug } }); i++) slug = `${base}-${i}`;

    const template = (Array.isArray(campaign.sectionTemplate) ? campaign.sectionTemplate : []) as string[];
    const content = await withPrismaRetry(() =>
      prisma.videoProduction.create({
        data: {
          campaignId,
          title,
          slug,
          description: body.description ? String(body.description) : null,
          versions: {
            create: [
              { stage: "idea", name: "v1", isCurrent: true, data: { titleOptions: [title], hook: "", lesson: "", notes: "" } },
              {
                stage: "script",
                name: "v1",
                isCurrent: true,
                data: { sections: template.map((name) => ({ id: newSectionId(), name, text: "" })) },
              },
            ],
          },
        },
      })
    );
    await prisma.productionCampaign.update({ where: { id: campaignId }, data: { updatedAt: new Date() } });
    return NextResponse.json({ content }, { status: 201 });
  } catch (err) {
    console.error("[production] create content failed", err);
    return NextResponse.json({ error: "Failed to create content" }, { status: 500 });
  }
}
