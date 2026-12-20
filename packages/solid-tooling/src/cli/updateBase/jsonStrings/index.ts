// keys: the keys that lead to the string, with an empty one for each array.
// start, end: the place of the value in the text, without its quotes.
type JsonString = {
  keys: string[]
  value: string
  start: number
  end: number
}

const TOKEN = /(?<string>"(?:[^"\\]|\\.)*")(?<colon>\s*:)?|[{}[\]]/gu

// The strings of a text that JSON.parse accepts. An edit at their place keeps
// the formatting of the file, which JSON.stringify would lose.
export function jsonStrings(text: string): JsonString[] {
  const strings: JsonString[] = []
  const parents: string[] = []
  let key = ''
  for (const { 0: token, index, groups } of text.matchAll(TOKEN)) {
    const { string, colon } = groups ?? {}
    if (string === undefined) {
      if (token === '{' || token === '[') parents.push(key)
      else parents.pop()
      key = ''
      continue
    }
    const value = String(JSON.parse(string))
    if (colon !== undefined) {
      key = value
      continue
    }
    strings.push({
      keys: [...parents.slice(1), key],
      value,
      start: index + 1,
      end: index + string.length - 1
    })
  }
  return strings
}
