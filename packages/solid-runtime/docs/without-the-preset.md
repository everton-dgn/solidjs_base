# Without the preset

[Runtime reference](README.md)

The entries with `None` in the preset column of
[Entry points](entry-points.md#entry-points) work with Vite and the Solid plugin
alone. This page wires two of them, the security headers and the theme, in a
server-rendered application that does not install `@evertondgn/solid-tooling`.

`createMiddleware` is one of the entries that need the preset. Without it,
register the security step in the middleware option of the Solid plugin:

```ts
// vite.config.ts
import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  plugins: [
    solid({
      start: { middleware: './src/middleware.ts', nodeServer: true },
      ssr: true
    })
  ]
})
```

```ts
// src/middleware.ts
import { createSecurityHeaders } from '@evertondgn/solid-runtime/middleware/security-headers'
import type { RequestEvent } from '@solidjs/web'

const { securityHeaders } = createSecurityHeaders()

export default (event: RequestEvent, next: () => Promise<Response>) =>
  securityHeaders(event.request, next)
```

`securityHeaders` creates the nonce of the request before the render. The
entries that the Solid plugin generates pass it to `renderToStream`, and
`requestNonce` gives the same value to a script that you write, such as the one
of the theme:

```ts
// src/theme.ts
import { defineTheme } from '@evertondgn/solid-runtime/theme/define-theme'

export const { createTheme, readTheme, themeColor, themeScript, defaultTheme } =
  defineTheme({
    cookieName: 'app-theme',
    colors: { light: '#ffffff', dark: '#09090b' }
  })
```

```tsx
// src/Document.tsx
import { requestNonce } from '@evertondgn/solid-runtime/middleware/security-headers'
import { getRequestEvent, HydrationScript, isServer } from '@solidjs/web'
import type { ParentProps } from 'solid-js'

import { defaultTheme, readTheme, themeColor, themeScript } from './theme.ts'

export default function Document(props: ParentProps) {
  const cookie = isServer
    ? (getRequestEvent()?.request.headers.get('cookie') ?? null)
    : undefined
  const theme = readTheme(cookie) ?? defaultTheme
  const nonce = isServer ? requestNonce() : undefined

  return (
    <html lang="en" class={theme === 'system' ? undefined : theme}>
      <head>
        <meta charset="utf-8" />
        <title>App</title>
        <meta name="theme-color" content={themeColor(theme)} />
        <script nonce={nonce}>{themeScript(theme)}</script>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  )
}
```

TypeScript resolves the package through the `solid` condition, which the tooling
would set for you:

```json
{
  "compilerOptions": {
    "customConditions": ["solid"]
  }
}
```

With these files and an `src/App.tsx`, `vp build` writes `dist/client` and
`dist/server`, and `node dist/server/node.js` serves the application. We ran
that on 2026-12-20 and opened the page in Chromium: the response had the eight
headers and the CSP, its four scripts carried the nonce, the class of the theme
was set, and the page hydrated with no message in the console. CI does not run
this application. It builds the same entries without the preset, loads them in
Node and checks the headers, the CSP and the theme script they produce.

The policy allows only external style sheets. An application that writes inline
styles changes `cspDirectives`, as in
[Security headers](middleware.md#security-headers).
