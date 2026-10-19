export const RESERVED_ALIASES = new Set<string>([
    // Application routes
    'api',
    'auth',
    'admin',
    'health',
    'login',
    'register',
    'dashboard',
    'settings',
    'profile',
    // Static / framework paths
    'static',
    '_next',
    'favicon.ico',
    'robots.txt',
    'sitemap.xml',
    // Common paths
    'about',
    'help',
    'terms',
    'privacy',
    'contact',
    'status',
    'docs',
])

export const isReservedAlias = (alias: string): boolean => {
    return RESERVED_ALIASES.has(alias.toLowerCase());
}