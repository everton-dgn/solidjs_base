import { getRequestEvent, type RequestEvent } from '@solidjs/web'
import { createRequestLocale } from 'virtual:solid-app/request-middleware'

import { apiRoutes } from '../apiRoutes/index.ts'
import { containFailures } from '../containFailures/index.ts'
import { requestPageBase } from '../helpers/requestPageBase/index.ts'
import { restrictPageMethods } from '../restrictPageMethods/index.ts'
import type { createSecurityHeaders } from '../securityHeaders/index.ts'
import type { Middleware, StartMiddleware } from '../types.ts'

type MiddlewareOptions = {
  security: ReturnType<typeof createSecurityHeaders>
  extra?: Middleware[]
  document?: StartMiddleware
}

type SecuredChain = Pick<MiddlewareOptions, 'security'> & {
  extra: Middleware[]
}

// An extra step can answer by itself, before the security step runs. Only that
// response takes the headers here: one that the security step wrote may have
// been changed by an extra step on its way out.
function secureChain({ security, extra }: SecuredChain): Middleware[] {
  if (extra.length === 0) return [security.securityHeaders]
  const reached = new WeakSet<RequestEvent>()
  function secureEarlyResponse(response: Response): Response {
    const event = getRequestEvent()
    return event && reached.has(event)
      ? response
      : security.applySecurityHeaders(response)
  }
  return [
    async (_request, next) => secureEarlyResponse(await next()),
    ...extra,
    (request, next) => {
      const event = getRequestEvent()
      if (event) reached.add(event)
      return security.securityHeaders(request, next)
    }
  ]
}

// Without translations, no locale step records the page of the request.
function keepPageBase(request: Request): void {
  const event = getRequestEvent()
  if (event) event.locals.localizedPageBase ??= requestPageBase(request)
}

export function createMiddleware({
  security,
  extra = [],
  document
}: MiddlewareOptions): StartMiddleware {
  const { applySecurityHeaders } = security
  const localizeRequest = createRequestLocale({ applySecurityHeaders })
  // API handlers may terminate the chain, including POST handlers on pages.
  const run = containFailures({
    chain: [
      ...secureChain({ security, extra }),
      apiRoutes,
      restrictPageMethods
    ],
    applySecurityHeaders
  })
  // Inner failures keep the request locale; the outer boundary covers locale resolution.
  const localized: Middleware = (request, next) =>
    localizeRequest({
      request,
      next: () => {
        keepPageBase(request)
        return run(request, next)
      }
    })
  const contained = containFailures({
    chain: [localized],
    applySecurityHeaders
  })
  if (!document) {
    return (event, next) =>
      contained(event.request, request => {
        if (request) event.request = request
        return next()
      })
  }
  return (event, next) => {
    let hasEnteredLocalizedChain = false
    const adaptDocument: Middleware = async (_request, render) =>
      document(event, () => {
        hasEnteredLocalizedChain = true
        return contained(event.request, request => {
          if (request) event.request = request
          return render()
        })
      })
    return containFailures({ chain: [adaptDocument], applySecurityHeaders })(
      event.request,
      () => {
        if (hasEnteredLocalizedChain) return next()
        return localizeRequest({ request: event.request, next })
      }
    )
  }
}
