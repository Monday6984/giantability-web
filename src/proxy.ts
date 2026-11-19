import { NextResponse } from 'next/server'

/**
 * Hacking probes and old WordPress file addresses (wp-login.php, xmlrpc.php, /wp-content/…, …).
 * The site isn't WordPress any more, so these get an immediate "gone" reply without running the
 * site or touching the database. Only the paths in the matcher below come through here.
 */
export function proxy() {
  return new NextResponse('Gone', {
    status: 410,
    headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=86400', 'X-Robots-Tag': 'noindex' },
  })
}

export const config = {
  matcher: ['/wp-admin/:path+', '/wp-content/:path*', '/wp-includes/:path*', '/wp-json/:path*', '/:file(.*\\.php)'],
}
