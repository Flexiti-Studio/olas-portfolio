import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import type { Prisma } from "@prisma/client";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { isStageId, newSectionId } from "@/lib/production/paths";

export const dynamic = "force-dynamic";

/** Starting data for a blank version of each stage. */
function blankData(stage: string, template: string[], title: string): Prisma.InputJsonValue {
  switch (stage) {
    case "idea":
      return { titleOptions: [title], hook: "", lesson: "", notes: "" };
    case "script":
      return { sections: template.map((name) => ({ id: newSectionId(), name, text: "" })) };
    case "published":
      return { youtubeUrl: "", publishedAt: "", doc: "" };
    default:
      return { doc: "" };
  }
}

/**
 * New version of a stage. Body: { stage, name?, copyFromId? }.
 * Copying duplicates the data and the asset rows (the files are shared, not
 * re-uploaded). The new version becomes the current one.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/production/[id]/versions">) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await ctx.params;
  try {
    const body = await req.json();
    if (!isStageId(body.stage)) return NextResponse.json({ error: "Unknown stage" }, { status: 400 });

    const content = await prisma.videoProduction.findUnique({ where: { id }, include: { campaign: true } });
    if (!content) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const existing = await prisma.stageVersion.count({ where: { productionId: id, stage: body.stage } });
    const source = body.copyFromId
      ? await prisma.stageVersion.findFirst({
          where: { id: String(body.copyFromId), productionId: id, stage: body.stage },
          include: { assets: true },
        })
      : null;
    if (body.copyFromId && !source) return NextResponse.json({ error: "Version to copy not found" }, { status: 404 });

    const template = (Array.isArray(content.campaign.sectionTemplate) ? content.campaign.sectionTemplate : []) as string[];
    const name = String(body.name || "").trim() || `v${existing + 1}`;

    const version = await withPrismaRetry(() =>
      prisma.$transaction(async (tx) => {
        await tx.stageVersion.updateMany({ where: { productionId: id, stage: body.stage }, data: { isCurrent: false } });
        return tx.stageVersion.create({
          data: {
            productionId: id,
            stage: body.stage,
            name,
            isCurrent: true,
            data: (source?.data as Prisma.InputJsonValue) ?? blankData(body.stage, template, content.title),
            assets: source
              ? {
                  create: source.assets.map((a) => ({
                    productionId: id,
                    kind: a.kind,
                    code: a.code,
                    label: a.label,
                    path: a.path,
                    source: a.source,
                    r2Key: a.r2Key,
                    url: a.url,
                    fileName: a.fileName,
                    mimeType: a.mimeType,
                    size: a.size,
                    licence: a.licence,
                    order: a.order,
                  })),
                }
              : undefined,
          },
        });
      })
    );
    return NextResponse.json({ version }, { status: 201 });
  } catch (err) {
    console.error("[production] create version failed", err);
    return NextResponse.json({ error: "Failed to create version" }, { status: 500 });
  }
}
