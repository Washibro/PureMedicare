import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "./lib/constants";

const DOCTOR_ONLY_DASHBOARD_PREFIXES = [
  "/dashboard/finance",
  "/dashboard/cms",
  "/dashboard/settings",
];

const DOCTOR_ONLY_API_PREFIXES = [
  "/api/finance",
  "/api/expenses",
  "/api/cms",
  "/api/settings",
  "/api/staff",
  "/api/import",
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isDashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isProtectedApi =
    pathname.startsWith("/api/dashboard") ||
    DOCTOR_ONLY_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!isDashboard && !isProtectedApi) {
    return NextResponse.next();
  }

  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: SESSION_COOKIE_NAME,
    secureCookie: process.env.NODE_ENV === "production",
  });

  if (!token?.id) {
    if (isProtectedApi) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (
    token.role !== "DOCTOR" &&
    DOCTOR_ONLY_DASHBOARD_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    const deniedUrl = new URL("/dashboard", req.url);
    deniedUrl.searchParams.set("denied", "1");
    return NextResponse.redirect(deniedUrl);
  }

  if (
    token.role !== "DOCTOR" &&
    DOCTOR_ONLY_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/api/dashboard/:path*",
    "/api/finance/:path*",
    "/api/expenses/:path*",
    "/api/cms/:path*",
    "/api/settings/:path*",
    "/api/staff/:path*",
    "/api/import/:path*",
  ],
};
