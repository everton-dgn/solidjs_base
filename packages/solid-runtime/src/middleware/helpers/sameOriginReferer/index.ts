export function sameOriginReferer(request: Request): URL | undefined {
  const referer = request.headers.get('referer')
  if (!referer || !URL.canParse(referer)) return undefined
  const source = new URL(referer)
  const isSameOrigin = source.origin === new URL(request.url).origin
  return isSameOrigin && !source.username && !source.password
    ? source
    : undefined
}
