// The editorial files of a site, which are its sitemap, robots.txt and
// llms.txt, expire together.
export function siteCacheControl(): string {
  return import.meta.env.PROD
    ? 'public, max-age=0, s-maxage=3600, stale-if-error=86400'
    : 'no-store'
}
