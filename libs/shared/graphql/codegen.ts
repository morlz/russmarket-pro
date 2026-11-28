import type { CodegenConfig } from '@graphql-codegen/cli'

const config = {
  schema: 'libs/shared/graphql/schema.graphql',
  documents: 'apps/frontend/src/**/*.graphql',
  generates: {
    'apps/frontend/src/graphql/__generated__/': {
      preset: 'client',
      presetConfig: { fragmentMasking: false },
      config: { useTypeImports: true, strictScalars: true }
    }
  }
} satisfies CodegenConfig

export default config
