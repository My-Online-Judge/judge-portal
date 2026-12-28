/** The admin console's own paths; `/administrator` is not one of them. */
export const isAdminPath = (path: string): boolean => path === '/admin' || path.startsWith('/admin/')
