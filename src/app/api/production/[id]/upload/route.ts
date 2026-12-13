import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { prisma } from "@/lib/prisma";
import { r2Client, getBucketName, PutObjectCommand } from "@/lib/r2";
import { errMessage } from "@/lib/production/paths";
import { productionKey } from "@/lib/production/server";

export const dynamic = "force-dynamic";

/**
 * Step 1 of an upload. Body (JSON): { fileName, contentType }.
 * Returns a presigned PUT URL so the browser sends the file straight to R2:
 * big WAVs and clips never pass through the server (Vercel caps bodies at 4.5 MB).
 *
 * Fallback (multipart form with a `file` field): the server stores the file itself.
 * Used when the bucket's CORS rules block the direct PUT (e.g. on localhost).
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/production/[id]/upload">) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await ctx.params;
  const exists = await prisma.videoProduction.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
      const key = productionKey(id, file.name);
      await r2Client.send(
        new PutObjectCommand({
          Bucket: getBucketName(),
          Key: key,
          Body: Buffer.from(await file.arrayBuffer()),
          ContentType: file.type || "application/octet-stream",
        })
      );
      return NextResponse.json({ key });
    }

    const { fileName, contentType } = await req.json();
    if (!fileName) return NextResponse.json({ error: "fileName is required" }, { status: 400 });
    const key = productionKey(id, String(fileName));
    const uploadUrl = await getSignedUrl(
      r2Client,
      new PutObjectCommand({
        Bucket: getBucketName(),
        Key: key,
        ContentType: contentType || "application/octet-stream",
      }),
      { expiresIn: 3600 }
    );
    return NextResponse.json({ key, uploadUrl });
  } catch (err) {
    console.error("[production] upload failed", err);
    return NextResponse.json({ error: "Upload failed: " + errMessage(err) }, { status: 500 });
  }
}
