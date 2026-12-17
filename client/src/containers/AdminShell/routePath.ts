/** The router path of a menu url, which holds the router base. */
export const toRoutePath = (url: string, routerBase: string): string =>
    url.startsWith(routerBase) ? url.slice(routerBase.length) : url;
