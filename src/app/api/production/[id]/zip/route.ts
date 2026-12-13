import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma } from "@/lib/prisma";
import { r2Client, getBucketName, GetObjectCommand } from "@/lib/r2";
import { ZipWriter } from "@/lib/production/zipStream";
import { STAGES, errMessage, resolveAssetPath, scriptToMarkdown, type ScriptSection } from "@/lib/production/paths";
import { resourcesToMarkdown } from "@/lib/production/resources";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // big voiceovers and clips take a while to stream

/** Links are fetched by the server, so never let one point at our own network. */
function isPrivateHost(url: string): boolean {
  const host = new URL(url).hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    /^(127|10)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^f[cd][0-9a-f]{2}:/.test(host)
  );
}

const text = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * Stream a zip laid out like The Builder's Library project, from the CURRENT
 * version of every stage:
 *   videos/<slug>/idea.md, script.md (from sections), sources.md (from resources),
 *                 media.md, voiceover.md, youtube.md
 *   public/<slug>/...  every uploaded file, and every link that is a direct file
 *   videos/<slug>/assets.json             manifest: versions used, paths, licences, what is missing
 *   videos/<slug>/production-checklist.md missing slots, links to fetch by hand, credits
 * Unzip it in the project root and the files land where the skills expect them.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/production/[id]/zip">) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await ctx.params;
  const production = await prisma.videoProduction.findUnique({
    where: { id },
    include: {
      versions: {
        where: { isCurrent: true },
        include: { assets: { orderBy: [{ kind: "asc" }, { order: "asc" }, { createdAt: "asc" }] } },
      },
      resources: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
    },
  });
  if (!production) return new Response("Not found", { status: 404 });

  const { slug } = production;
  const current = Object.fromEntries(production.versions.map((v) => [v.stage, v]));
  const dataOf = (stage: string) => (current[stage]?.data ?? {}) as Record<string, unknown>;
  const assets = production.versions.flatMap((v) => v.assets);

  // ---- documents
  const docs: Record<string, string> = {};
  if (current.idea) {
    const idea = dataOf("idea");
    const options = (Array.isArray(idea.titleOptions) ? idea.titleOptions : []) as string[];
    docs["idea.md"] = [
      `# ${production.title}`,
      "",
      production.description?.trim() ?? "",
      "",
      "## Title options",
      "",
      ...options.map((t) => `- ${t}`),
      "",
      "## Hook",
      "",
      text(idea.hook),
      "",
      "## Lesson / your move",
      "",
      text(idea.lesson),
      "",
      "## Notes",
      "",
      text(idea.notes),
      "",
    ].join("\n");
  }
  const sections = (dataOf("script").sections ?? []) as ScriptSection[];
  if (sections.some((s) => s.text?.trim())) docs["script.md"] = scriptToMarkdown(production.title, sections);
  if (production.resources.length) docs["sources.md"] = resourcesToMarkdown(production.title, production.resources);
  for (const st of STAGES) {
    if (st.doc && st.id !== "idea" && st.id !== "script") docs[st.doc] = text(dataOf(st.id).doc);
  }
  const published = dataOf("published");
  if (text(published.youtubeUrl)) {
    const when = text(published.publishedAt) ? ` (published ${text(published.publishedAt)})` : "";
    docs["youtube.md"] = `YouTube: ${text(published.youtubeUrl)}${when}\n\n${docs["youtube.md"] ?? ""}`;
  }

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const zip = new ZipWriter(writer);

  const build = async () => {
    const manifest: Record<string, unknown>[] = [];
    const missing: string[] = [];
    const manualLinks: string[] = [];
    const failed: string[] = [];

    for (const [name, body] of Object.entries(docs)) {
      if (body.trim()) await zip.add(`videos/${slug}/${name}`, body);
    }

    for (const a of assets) {
      const target = resolveAssetPath(a.path, slug);
      const entry = {
        code: a.code,
        kind: a.kind,
        label: a.label,
        path: target,
        source: a.source,
        url: a.url,
        licence: a.licence,
        status: "included",
      };
      const tag = a.code ? `**${a.code}** ` : "";

      try {
        if (a.source === "upload" && a.r2Key) {
          const obj = await r2Client.send(new GetObjectCommand({ Bucket: getBucketName(), Key: a.r2Key }));
          if (!obj.Body) throw new Error("empty object");
          entry.path = await zip.add(target, obj.Body.transformToWebStream(), obj.LastModified ?? a.updatedAt);
        } else if (a.source === "link" && a.url) {
          // Only direct file links are bundled; web pages (YouTube, Drive viewers…) are listed instead.
          if (isPrivateHost(a.url)) throw new Error("private/internal address not allowed");
          const res = await fetch(a.url, { redirect: "follow", signal: AbortSignal.timeout(60_000) });
          const type = res.headers.get("content-type") || "";
          if (res.ok && res.body && !type.includes("text/html")) {
            entry.path = await zip.add(target, res.body as ReadableStream<Uint8Array>);
          } else {
            await res.body?.cancel();
            entry.status = "link-only";
            manualLinks.push(`- ${tag}${a.label}: ${a.url} → save as \`${target}\``);
          }
        } else {
          entry.status = "missing";
          missing.push(`- [ ] ${tag}${a.label} → \`${target}\``);
        }
      } catch (err) {
        console.error("[production] zip entry failed", a.id, err);
        entry.status = "failed";
        failed.push(`- ${a.label} (${a.url || a.fileName || a.id}): ${errMessage(err)}`);
      }
      manifest.push(entry);
    }

    const credits = assets
      .filter((a) => a.licence?.trim())
      .map((a) => `- ${a.code ? `${a.code} ` : ""}${a.label}: ${a.licence}`);
    const unverified = production.resources
      .filter((r) => r.status !== "verified")
      .map((r) => `- [ ] ${r.title} (${r.status})${r.claims ? `: ${r.claims}` : ""}`);
    const versionsUsed = STAGES.map((st) => `- ${st.label}: ${current[st.id]?.name ?? "no version yet"}`);

    await zip.add(
      `videos/${slug}/assets.json`,
      JSON.stringify(
        {
          title: production.title,
          slug,
          status: production.status,
          exportedAt: new Date().toISOString(),
          versions: Object.fromEntries(production.versions.map((v) => [v.stage, v.name])),
          assets: manifest,
        },
        null,
        2
      )
    );

    const section = (title: string, lines: string[], empty: string) =>
      `## ${title}\n\n${lines.length ? lines.join("\n") : empty}\n`;
    await zip.add(
      `videos/${slug}/production-checklist.md`,
      [
        `# Production checklist: ${production.title}`,
        "",
        `Exported ${new Date().toUTCString()} from the admin Production hub. Unzip in the project root.`,
        "",
        section("Versions in this zip", versionsUsed, ""),
        section("Still missing", missing, "Nothing: every slot has a file."),
        section("Sources not verified yet", unverified, "All sources verified."),
        section("Links to fetch by hand", manualLinks, "None."),
        section("Failed to download", failed, "None."),
        section("Licences and credits", credits, "No licence notes recorded."),
      ].join("\n")
    );

    await zip.finish();
  };

  build().catch(async (err) => {
    console.error("[production] zip build failed", err);
    await writer.abort(err).catch(() => {});
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
