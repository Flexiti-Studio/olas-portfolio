import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const { jobUrl, screenshotUrl } = await req.json();

    const application = await prisma.taskApplication.update({
      where: { id },
      data: {
        job_url: jobUrl,
        screenshot_url: screenshotUrl
      }
    });

    return NextResponse.json(application);
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
