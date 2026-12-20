type HeaderCompletion = {
  response: Response
  applySecurityHeaders: (response: Response) => Response
}

// A name that no response uses, only to write to the headers.
const PROBE_HEADER = 'x-solid-runtime-probe'

// Adds the security headers that the response does not have, so a value that
// its author chose stays. A response with immutable headers, such as the one of
// fetch(), is copied even when nothing is missing, because later steps write to
// the response.
export function completeSecurityHeaders({
  response,
  applySecurityHeaders
}: HeaderCompletion): Response {
  const { headers: secured } = applySecurityHeaders(
    new Response(null, { headers: response.headers })
  )
  const missing = [...secured].filter(([name]) => !response.headers.has(name))
  try {
    response.headers.delete(PROBE_HEADER)
    for (const [name, value] of missing) response.headers.set(name, value)
    return response
  } catch {
    const copy = new Response(response.body, response)
    for (const [name, value] of missing) copy.headers.set(name, value)
    return copy
  }
}
