type NameCase = { pattern: string; example: string }

export type ClassCase = 'snake_case' | 'camelCase' | 'kebab-case'
export type FileCase = Exclude<ClassCase, 'snake_case'>

export const NAME_CASES: Record<ClassCase, NameCase> = {
  snake_case: {
    pattern: '[a-z][a-z0-9]*(?:_[a-z0-9]+)*',
    example: 'variant_default'
  },
  camelCase: {
    pattern: '[a-z][a-z0-9]*(?:[A-Z][a-z0-9]*)*',
    example: 'variantDefault'
  },
  'kebab-case': {
    pattern: '[a-z][a-z0-9]*(?:-[a-z0-9]+)*',
    example: 'variant-default'
  }
}
