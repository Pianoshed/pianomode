import { NextResponse, type NextRequest } from "next/server";


const GSI = "https://accounts.google.com/gsi/";
const GTM = "https://www.googletagmanager.com";
const GA = "https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.google.com https://*.g.doubleclick.net";

function policy(nonce: string, strict: boolean): string {
  const script = strict
    ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${GSI}client ${GTM}`
    : `script-src 'self' 'unsafe-inline' ${GSI}client ${GTM}`;
  return [
    "default-src 'self'",
    script,
    `style-src 'self' 'unsafe-inline' ${GSI}style`,
    `frame-src ${GSI}`,
    `img-src 'self' data: blob: ${GA}`,
    "font-src 'self' data:",
    "media-src 'self' blob: data:",
    `connect-src 'self' blob: ${GSI} ${GA}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

export function middleware(request: NextRequest) {
  // Development tooling needs eval, so no policy there.
  if (process.env.NODE_ENV !== "production") return NextResponse.next();

  const nonce = btoa(crypto.randomUUID());
  const enforceStrict = process.env.CSP_ENFORCE_STRICT === "true";
  const csp = policy(nonce, enforceStrict);

  // Next.js reads the nonce from the request's policy and puts it on its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Pages only: not the API, static files, images or the icon.
  matcher: [{ source: "/((?!api/|_next/static|_next/image|favicon.ico).*)" }],
};