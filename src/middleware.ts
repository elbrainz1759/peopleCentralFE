import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
    const token = request.cookies.get('auth_token')?.value;
    const { pathname } = request.nextUrl;

    console.log(`Middleware tracing: ${pathname}, token present: ${!!token}`);

    // Public routes that don't need authentication
    const publicRoutes = ['/', '/signup', '/forgot-password'];

    const isPublicRoute = publicRoutes.includes(pathname);

    // External (unregistered) supervisors approve/reject by clicking a
    // one-time emailed link — they have no People Central account to log
    // into, so this route is always accessible regardless of auth state
    // (unlike publicRoutes above, an already-logged-in HR user who clicks
    // the same link shouldn't be bounced away from it either).
    const isExternalReview = pathname.startsWith('/leave/external-review/');

    // If the user is unauthenticated and trying to access a protected route
    if (!token && !isPublicRoute && !isExternalReview) {
        // Redirect to signin (now at root)
        return NextResponse.redirect(new URL('/', request.url));
    }

    if (isExternalReview) {
        return NextResponse.next();
    }

    // Allow authenticated users to access the change-password page freely
    if (token && pathname === '/change-password') {
        return NextResponse.next();
    }

    // If the user is authenticated and trying to access an auth route (like login or signup)
    if (token && isPublicRoute) {
        // Redirect to dashboard
        return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    return NextResponse.next();
}

// Config to match all routes except static files and api routes
export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - icon.svg (Next.js app-icon/favicon file-convention route)
         */
        '/((?!api|_next/static|_next/image|images|favicon.ico|icon.svg).*)',
    ],
};
