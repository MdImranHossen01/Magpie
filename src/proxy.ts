import NextAuth from "next-auth";
import authConfig from "./auth.config";
import { NextRequest, NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

const ADMIN_ROLES = new Set([
  "super_admin",
  "admin",
  "partner",
  "accountant",
  "staff",
  "manager",
  "moderator",
]);

function getSafeRedirectUrl(req: any, path: string): URL {
  const forwardedHost = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const forwardedProto =
    req.headers.get("x-forwarded-proto") ||
    (req.url && req.url.startsWith("https:") ? "https" : "http");
  if (
    forwardedHost &&
    !forwardedHost.startsWith("localhost:") &&
    forwardedHost !== "localhost" &&
    forwardedHost !== "127.0.0.1"
  ) {
    return new URL(path, `${forwardedProto}://${forwardedHost}`);
  }
  return new URL(path, req.nextUrl);
}

export async function proxy(req: NextRequest, ctx: any) {
  const { nextUrl } = req;

  const isAuthRoute =
    nextUrl.pathname.startsWith("/login") ||
    nextUrl.pathname.startsWith("/register") ||
    nextUrl.pathname.startsWith("/forgot-password") ||
    nextUrl.pathname.startsWith("/reset-password");

  const isAdminRoute = nextUrl.pathname.startsWith("/admin");
  const isProtectedDashboard =
    nextUrl.pathname === "/dashboard" ||
    (nextUrl.pathname.startsWith("/dashboard/") && nextUrl.pathname !== "/dashboard/wishlist");

  if (isAuthRoute || isAdminRoute || isProtectedDashboard) {
    return (authProxy as any)(req, ctx);
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", nextUrl.pathname);
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("x-pathname", nextUrl.pathname);
  return response;
}

const authProxy = auth(async (req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const email = req.auth?.user?.email?.toLowerCase();
  const rawRole = (req.auth?.user as any)?.role as string | undefined;
  const role = email === "imranshuvo101@gmail.com" ? "super_admin" : rawRole;

  const isAuthRoute =
    nextUrl.pathname.startsWith("/login") ||
    nextUrl.pathname.startsWith("/register") ||
    nextUrl.pathname.startsWith("/forgot-password") ||
    nextUrl.pathname.startsWith("/reset-password");
  const isAdminRoute = nextUrl.pathname.startsWith("/admin");

  // Redirect logged-in users away from auth pages
  if (isAuthRoute && isLoggedIn) {
    if (role && ADMIN_ROLES.has(role)) {
      return NextResponse.redirect(getSafeRedirectUrl(req, "/admin/dashboard"));
    }
    return NextResponse.redirect(getSafeRedirectUrl(req, "/"));
  }

  // Admin route RBAC protection
  if (isAdminRoute) {
    if (!isLoggedIn) {
      return NextResponse.redirect(getSafeRedirectUrl(req, "/login"));
    }

    if (!role || !ADMIN_ROLES.has(role)) {
      return NextResponse.redirect(getSafeRedirectUrl(req, "/"));
    }

    // Role-specific path restrictions
    const roleAllowedPaths: Record<string, string[]> = {
      partner: [
        "/admin/dashboard",
        "/admin/partners",
        "/admin/partner-ledger",
        "/admin/profit-distribution",
        "/admin/accounting",
        "/admin/magpie-reports",
        "/admin/corporate-orders",
        "/admin/notifications",
      ],
      accountant: [
        "/admin/dashboard",
        "/admin/corporate-orders",
        "/admin/partners",
        "/admin/partner-ledger",
        "/admin/profit-distribution",
        "/admin/accounting",
        "/admin/magpie-reports",
        "/admin/accounts",
        "/admin/expenses-incomes",
        "/admin/ledger",
        "/admin/loans",
        "/admin/suppliers",
        "/admin/supplier-bills",
        "/admin/bills",
        "/admin/notifications",
      ],
      staff: [
        "/admin/dashboard",
        "/admin/products",
        "/admin/categories",
        "/admin/brands",
        "/admin/quotations",
        "/admin/corporate-orders",
        "/admin/portfolio",
        "/admin/cms",
        "/admin/blogs",
        "/admin/chalans",
        "/admin/notifications",
      ],
    };

    const allowedForRole = roleAllowedPaths[role];
    if (allowedForRole) {
      const ok = allowedForRole.some(
        (p) => nextUrl.pathname === p || nextUrl.pathname.startsWith(p + "/")
      );
      if (!ok) {
        return NextResponse.redirect(getSafeRedirectUrl(req, "/admin/dashboard"));
      }
    }

    // /admin/system-design for super_admin only
    if (
      nextUrl.pathname.startsWith("/admin/system-design") &&
      role !== "super_admin"
    ) {
      return NextResponse.redirect(getSafeRedirectUrl(req, "/admin/dashboard"));
    }
  }

  // /dashboard redirect
  if (nextUrl.pathname === "/dashboard") {
    if (role && ADMIN_ROLES.has(role)) {
      return NextResponse.redirect(getSafeRedirectUrl(req, "/admin/dashboard"));
    }
    if (!isLoggedIn) {
      return NextResponse.redirect(getSafeRedirectUrl(req, "/login"));
    }
  } else if (
    nextUrl.pathname.startsWith("/dashboard/") &&
    nextUrl.pathname !== "/dashboard/wishlist"
  ) {
    if (!isLoggedIn) {
      return NextResponse.redirect(getSafeRedirectUrl(req, "/login"));
    }
  }

  req.headers.set("x-pathname", nextUrl.pathname);
  const response = NextResponse.next({
    request: { headers: req.headers },
  });
  response.headers.set("x-pathname", nextUrl.pathname);
  return response;
});

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|sitemap.xml|robots.txt|manifest.json|manifest.webmanifest|sw.js|assets|icons|.*\\.(?:png|jpg|jpeg|gif|webp|svg|woff|woff2|ttf|css|js)$).*)",
  ],
};
