import { NextResponse } from "next/server";
import { CLINIC } from "@/lib/clinic";
import { getAppUrl } from "@/lib/env";
import { renderQrPngBuffer } from "@/lib/qr";
import { requirePermission } from "@/lib/rbac";

// Allow-listed targets only — never turns the server into an arbitrary URL QR proxy.
function resolvePosterTarget(target: string | null): { url: string; filename: string } | null {
  const base = getAppUrl();
  switch (target) {
    case "book":
      return { url: `${base}/book`, filename: "pure-medicare-book-qr.png" };
    case "assessment":
      return { url: `${base}/assessment`, filename: "pure-medicare-assessment-qr.png" };
    case "map":
      return { url: CLINIC.mapUrl, filename: "pure-medicare-mirpur2-map-qr.png" };
    default:
      return null;
  }
}

export async function GET(req: Request) {
  const auth = await requirePermission("QR_SCAN_AND_GENERATE", req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const resolved = resolvePosterTarget(url.searchParams.get("target"));
  if (!resolved) {
    return NextResponse.json({ error: "Invalid poster target" }, { status: 400 });
  }

  const png = await renderQrPngBuffer(resolved.url, 640);
  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${resolved.filename}"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
