import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import type { Prisma } from "@prisma/client";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import {
  SLUG_TOKEN,
  countWords,
  defaultAssetPath,
  isAssetKind,
  normalizeAssetPath,
  takeFileName,
  type ScriptSection,
} from "@/lib/production/paths";
import { parseMediaSlots } from "@/lib/production/mediaMd";
import { isProductionKey } from "@/lib/production/server";

export const dynamic = "force-dynamic";

function isHttpUrl(v: unknown): v is string {
  try {
    const u = new URL(String(v));
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Add assets to a stage version. Body always has `versionId`, plus one of:
 *  - { kind, source: "upload", r2Key, fileName, mimeType, size, label?, path?, code?, licence? }
 *  - { kind, source: "link", url, label?, path?, code?, licence? }
 *  - { kind, source: "slot", label, path?, code?, licence? }   (placeholder to fill later)
 *  - { importMediaMd: true }    one slot per IMG/VID row of this version's media.md
 *  - { takesFromScript: true }  one voiceover slot per section of the current script
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/production/[id]/assets">) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await ctx.params;
  try {
    const body = await req.json();
    const version = await prisma.stageVersion.findFirst({
      where: { id: String(body.versionId ?? ""), productionId: id },
      include: { assets: { select: { code: true, path: true } }, production: { include: { campaign: true } } },
    });
    if (!version) return NextResponse.json({ error: "Version not found" }, { status: 404 });

    const haveCodes = new Set(version.assets.map((a) => a.code).filter(Boolean));
    const havePaths = new Set(version.assets.map((a) => a.path));

    if (body.importMediaMd) {
      // IMG rows become slots in this (Images) version; VID rows go to the current
      // Video clips version, which is started as v1 if there is none yet.
      const media = String((version.data as Record<string, unknown>)?.doc ?? "");
      const parsed = parseMediaSlots(media);
      const images = parsed.filter((s) => s.kind === "image" && !haveCodes.has(s.code));
      const vidRows = parsed.filter((s) => s.kind === "video");

      let videoVersion = vidRows.length
        ? await prisma.stageVersion.findFirst({
            where: { productionId: id, stage: "video", isCurrent: true },
            include: { assets: { select: { code: true } } },
          })
        : null;
      if (vidRows.length && !videoVersion) {
        videoVersion = await prisma.stageVersion.create({
          data: { productionId: id, stage: "video", name: "v1", isCurrent: true, data: { doc: "" } },
          include: { assets: { select: { code: true } } },
        });
      }
      const haveVid = new Set(videoVersion?.assets.map((a) => a.code));
      const videos = vidRows.filter((s) => !haveVid.has(s.code));

      const rows = [
        ...images.map((s, i) => ({ ...s, productionId: id, versionId: version.id, source: "slot", order: i })),
        ...videos.map((s, i) => ({ ...s, productionId: id, versionId: videoVersion!.id, source: "slot", order: i })),
      ];
      if (rows.length) await prisma.productionAsset.createMany({ data: rows });
      return NextResponse.json({ created: rows.length, images: images.length, videos: videos.length });
    }

    if (body.takesFromScript) {
      const script = await prisma.stageVersion.findFirst({ where: { productionId: id, stage: "script", isCurrent: true } });
      const sections = (((script?.data as Record<string, unknown>)?.sections ?? []) as ScriptSection[]).filter(
        (s) => s.name?.trim()
      );
      if (!sections.length) return NextResponse.json({ error: "The current script has no sections" }, { status: 400 });
      const wpm = version.production.campaign.wordsPerMinute || 150;
      const takes = sections
        .map((s, i) => {
          const file = takeFileName(i, s.name, countWords(s.text ?? ""), wpm);
          return {
            productionId: id,
            versionId: version.id,
            kind: "voiceover",
            code: `TAKE${i + 1}`,
            label: `Take ${i + 1}: ${s.name}`,
            path: `public/${SLUG_TOKEN}/Voice Over/${file}`,
            source: "slot",
            order: i,
          };
        })
        .filter((t) => !haveCodes.has(t.code) && !havePaths.has(t.path));
      if (takes.length) await prisma.productionAsset.createMany({ data: takes });
      return NextResponse.json({ created: takes.length });
    }

    if (!isAssetKind(body.kind)) return NextResponse.json({ error: "Unknown asset kind" }, { status: 400 });
    const source = body.source;
    const data: Record<string, unknown> = {
      productionId: id,
      versionId: version.id,
      kind: body.kind,
      code: body.code ? String(body.code).toUpperCase() : null,
      licence: body.licence ? String(body.licence) : null,
      source,
    };

    if (source === "upload") {
      if (!isProductionKey(body.r2Key, id)) return NextResponse.json({ error: "Bad upload key" }, { status: 400 });
      data.r2Key = body.r2Key;
      data.fileName = String(body.fileName || body.r2Key.split("/").pop());
      data.mimeType = body.mimeType ? String(body.mimeType) : null;
      data.size = Number.isFinite(body.size) ? Math.round(body.size) : null;
    } else if (source === "link") {
      if (!isHttpUrl(body.url)) return NextResponse.json({ error: "Link must be an http(s) URL" }, { status: 400 });
      data.url = body.url;
      data.fileName = decodeURIComponent(new URL(body.url).pathname.split("/").pop() || "") || null;
    } else if (source !== "slot") {
      return NextResponse.json({ error: "source must be upload, link or slot" }, { status: 400 });
    }

    const nameForPath = String(data.fileName || body.label || "file");
    data.path = (body.path && normalizeAssetPath(String(body.path))) || defaultAssetPath(body.kind, nameForPath);
    data.label = String(body.label || data.fileName || data.url || "Untitled").slice(0, 300);
    data.order = await prisma.productionAsset.count({ where: { versionId: version.id, kind: body.kind } });

    const asset = await withPrismaRetry(() =>
      prisma.productionAsset.create({ data: data as Prisma.ProductionAssetUncheckedCreateInput })
    );
    await prisma.videoProduction.update({ where: { id }, data: { updatedAt: new Date() } });
    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    console.error("[production] add asset failed", err);
    return NextResponse.json({ error: "Failed to add asset" }, { status: 500 });
  }
}
