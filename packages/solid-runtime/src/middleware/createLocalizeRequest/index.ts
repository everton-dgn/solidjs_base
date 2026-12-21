import { getRequestEvent } from '@solidjs/web'
import {
  shouldRedirect,
  paraglideMiddleware
} from 'virtual:solid-app/locale-request'

import type { LocalizeRequestOptions } from '../../@types/solid.d.ts'
import { requestPageBase } from '../helpers/requestPageBase/index.ts'
import { sameOriginReferer } from '../helpers/sameOriginReferer/index.ts'
import { isServerFunctionPath } from '../requestClassification/index.ts'
import { persistLocale } from './persistLocale/index.ts'

const HTTP_TEMPORARY_REDIRECT = 307

// The referring page decides the locale. Without one, the cookie and the
// language negotiation of the call do.
function serverFunctionLocale(request: Request): Request {
  const headers = new Headers(request.headers)
  headers.delete('sec-fetch-dest')
  return new Request(sameOriginReferer(request) ?? request.url, { headers })
}

type CreateLocalizeRequestOptions = {
  applySecurityHeaders: (response: Response) => Response
}

export function createLocalizeRequest({
  applySecurityHeaders
}: CreateLocalizeRequestOptions) {
  return async function localizeRequest({
    request,
    next: proceed
  }: LocalizeRequestOptions): Promise<Response> {
    const { pathname } = new URL(request.url)
    const isServerFunction = isServerFunctionPath(pathname)
    const pageBase = requestPageBase(request)
    const event = getRequestEvent()
    if (event) event.locals.localizedPageBase = pageBase
    if (!isServerFunction && pageBase === undefined) return proceed()
    const localeRequest = isServerFunction
      ? serverFunctionLocale(request)
      : request
    const decision = isServerFunction
      ? undefined
      : await shouldRedirect({ request: localeRequest })
    if (decision?.shouldRedirect && decision.redirectUrl) {
      return persistLocale({
        request,
        locale: decision.locale,
        response: applySecurityHeaders(
          new Response(null, {
            status: HTTP_TEMPORARY_REDIRECT,
            headers: {
              location: decision.redirectUrl.href,
              'cache-control': 'private, no-store',
              vary: 'Cookie, Accept-Language'
            }
          })
        )
      })
    }
    return paraglideMiddleware(localeRequest, async ({ locale }) => {
      const response = await proceed()
      response.headers.set('content-language', locale)
      return isServerFunction
        ? response
        : persistLocale({ request, response, locale })
    })
  }
}
