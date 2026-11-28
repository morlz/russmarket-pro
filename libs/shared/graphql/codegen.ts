import type { CodegenConfig } from '@graphql-codegen/cli'

const schemaTypes = 'libs/shared/graphql/__generated__/types.ts'

const config = {
  schema: 'libs/shared/graphql/schema.graphql',
  documents: 'apps/frontend/src/**/*.graphql',
  config: { useTypeImports: true, strictScalars: true },
  generates: {
    [schemaTypes]: {
      plugins: ['typescript-operations'],
      config: { generateOperationTypes: false }
    },
    'apps/frontend/src/': {
      preset: 'near-operation-file',
      presetConfig: { folder: '__generated__', extension: '.generated.ts' },
      plugins: ['typescript-operations', 'typed-document-node'],
      config: { importSchemaTypesFrom: schemaTypes }
    }
  }
} satisfies CodegenConfig

export default config
