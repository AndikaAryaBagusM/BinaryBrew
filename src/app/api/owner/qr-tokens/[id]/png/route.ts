import { NextResponse } from "next/server";
import { routeWithParams } from "@/lib/http";
import { sessionFromRequest } from "@/modules/auth/request";
import { getQrPng } from "@/modules/menu/service";

// O-16 "Unduh PNG": the code as a printable image.
export const GET = routeWithParams<{ id: string }>(
  async (request, { params }) => {
    const { id } = await params;
    const { filename, png } = await getQrPng(
      await sessionFromRequest(request),
      id,
    );
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  },
);
