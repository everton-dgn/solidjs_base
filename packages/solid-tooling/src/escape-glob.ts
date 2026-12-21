// A path given to a tool that reads globs, such as the folder of a dynamic
// route or the root of an application, matches only itself. A class escapes each
// character because Stylelint turns the backslash into a separator.
export function escapeGlob(file: string): string {
  return file.replaceAll(/[()*?[\]{}]/gu, '[$&]')
}
