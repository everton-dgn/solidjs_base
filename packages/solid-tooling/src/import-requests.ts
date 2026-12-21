type ModuleSource = { file: string; source: string }

// The argument of a dynamic import as the source spells it: a string, or a
// template without an expression. A path that the code builds has no value here.
const LITERAL =
  /^(?:(?<quote>["'])(?<text>[^"']*)\k<quote>|`(?<template>(?:[^$`]|\$(?!\{))*)`)$/u

// The modules that a file imports or exports again. The parser of vite-plus
// tells the imports from the same text in a comment or a string.
export async function importRequests({
  file,
  source
}: ModuleSource): Promise<string[]> {
  const { parse } = await import('vite-plus')
  const { module } = await parse(file, source)
  return [
    ...module.staticImports.map(({ moduleRequest }) => moduleRequest.value),
    ...module.staticExports.flatMap(({ entries }) =>
      entries.flatMap(({ moduleRequest }) =>
        moduleRequest ? [moduleRequest.value] : []
      )
    ),
    ...module.dynamicImports.flatMap(({ moduleRequest }) => {
      const argument = source.slice(moduleRequest.start, moduleRequest.end)
      const groups = LITERAL.exec(argument)?.groups
      const request = groups?.text ?? groups?.template
      return request === undefined ? [] : [request]
    })
  ]
}
