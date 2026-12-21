import {
  isPagePath,
  isServerFunctionPath
} from '../../requestClassification/index.ts'
import { sameOriginReferer } from '../sameOriginReferer/index.ts'

// The page that a relative redirect starts from. A server function has an
// address of its own, so the page that called it comes from the Referer.
export function requestPageBase(request: Request): string | undefined {
  const { pathname } = new URL(request.url)
  if (isServerFunctionPath(pathname)) {
    const source = sameOriginReferer(request)
    if (!source) return undefined
    return isPagePath({ pathname: source.pathname, method: 'GET' })
      ? source.href
      : undefined
  }
  const { method } = request
  const isRead = method === 'GET' || method === 'HEAD'
  return isRead && isPagePath({ pathname, method }) ? request.url : undefined
}
