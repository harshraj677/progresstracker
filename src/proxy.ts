import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "default-secret-change-me-in-production"
);

const COOKIE_NAME = "teacher_session";

export async function proxy(request: NextRequest) {
  // Protect /<slug>/teacher routes (except /<slug>/teacher/login)
  const teacherMatch = request.nextUrl.pathname.match(/^\/([^\/]+)\/teacher/);
  if (!teacherMatch) return NextResponse.next();

  const slug = teacherMatch[1];
  const isLoginPage = request.nextUrl.pathname === `/${slug}/teacher/login`;

  const token = request.cookies.get(COOKIE_NAME)?.value;
  let isAuthenticated = false;

  if (token) {
    try {
      await jwtVerify(token, SECRET);
      isAuthenticated = true;
    } catch {
      // Invalid/expired token
    }
  }

  if (!isAuthenticated && !isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = `/${slug}/teacher/login`;
    return NextResponse.redirect(url);
  }

  if (isAuthenticated && isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = `/${slug}/teacher/dashboard`;
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
