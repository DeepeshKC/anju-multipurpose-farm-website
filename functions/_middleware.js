export async function onRequest(context) {
  const url = new URL(context.request.url);
  const production = new Set(['www.anjumultipurposefarm.com.np', 'anjumultipurposefarm.com.np']).has(url.hostname);
  const response = await context.next();
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (new URL(context.request.url).pathname.startsWith('/api/admin/')) headers.set('Cache-Control', 'no-store');
  if (!production || /^\/(?:admin|api)(?:\/|$)/.test(url.pathname)) headers.set('X-Robots-Tag', 'noindex, nofollow');
  if ((url.hostname === 'anju-farm-staging.pages.dev' || url.hostname.endsWith('.anju-farm-staging.pages.dev')) && (headers.get('Content-Type') || '').includes('text/html')) {
    headers.delete('Content-Security-Policy-Report-Only');
    headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://res.cloudinary.com; connect-src 'self' https://api.cloudinary.com https://cloudflareinsights.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  }
  return new Response(response.body, {status: response.status, statusText: response.statusText, headers});
}
