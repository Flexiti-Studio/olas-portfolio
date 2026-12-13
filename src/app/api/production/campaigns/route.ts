import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { DEFAULT_SECTION_TEMPLATE, slugify } from "@/lib/production/paths";

export const dynamic = "force-dynamic";

/** All campaigns with how many contents each has, per stage. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const rows = await withPrismaRetry(() =>
      prisma.productionCampaign.findMany({
        orderBy: { updatedAt: "desc" },
        include: { contents: { select: { status: true } } },
      })
    );
    const campaigns = rows.map(({ contents, ...c }) => ({
      ...c,
      contentCount: contents.length,
      byStatus: contents.reduce<Record<string, number>>((acc, x) => ({ ...acc, [x.status]: (acc[x.status] ?? 0) + 1 }), {}),
    }));
    return NextResponse.json({ campaigns });
  } catch (err) {
    console.error("[production] campaigns list failed", err);
    return NextResponse.json({ error: "Failed to load campaigns" }, { status: 500 });
  }
}

/** Body: { name, description?, sectionTemplate?: string[], wordsPerMinute? } */
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });

    const base = slugify(name) || "campaign";
    let slug = base;
    for (let i = 2; await prisma.productionCampaign.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;

    const template = Array.isArray(body.sectionTemplate)
      ? body.sectionTemplate.map(String).map((s: string) => s.trim()).filter(Boolean)
      : DEFAULT_SECTION_TEMPLATE;

    const campaign = await withPrismaRetry(() =>
      prisma.productionCampaign.create({
        data: {
          name,
          slug,
          description: body.description ? String(body.description) : null,
          sectionTemplate: template,
          wordsPerMinute: Number.isFinite(body.wordsPerMinute) ? Math.round(body.wordsPerMinute) : 150,
        },
      })
    );
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    console.error("[production] create campaign failed", err);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}
