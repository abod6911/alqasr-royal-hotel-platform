import { NextResponse, type NextRequest } from "next/server";
import {
  STAFF_SESSION_COOKIE_NAME,
  verifyStaffSessionJwt,
  type StaffRoleClaim,
} from "@/lib/security/session-edge";

const LOCALE_COOKIE_NAME = "hotel_locale";

const ROUTE_ROLE_RULES: Array<{
  prefix: string;
  roles: readonly StaffRoleClaim[];
}> = [
  {
    prefix: "/admin",
    roles: ["PLATFORM_OWNER"],
  },
  {
    prefix: "/owner",
    roles: ["HOTEL_OWNER", "PLATFORM_OWNER"],
  },
  {
    prefix: "/reception",
    roles: ["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"],
  },
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const matchedRule = ROUTE_ROLE_RULES.find(
    (rule) => pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)
  );

  if (matchedRule) {
    const token = request.cookies.get(STAFF_SESSION_COOKIE_NAME)?.value;
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const claims = await verifyStaffSessionJwt(token);
    if (!claims) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      loginUrl.searchParams.set("error", "session_expired");
      return NextResponse.redirect(loginUrl);
    }

    if (!matchedRule.roles.includes(claims.role)) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("error", "forbidden");
      return NextResponse.redirect(loginUrl);
    }
  }

  const response = NextResponse.next();

  // Default language: Arabic (RTL) if no preference cookie is set yet
  if (!request.cookies.get(LOCALE_COOKIE_NAME)) {
    response.cookies.set(LOCALE_COOKIE_NAME, "ar", {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
