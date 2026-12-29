import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
    },
  },
  {
    files: ['scripts/**/*.ts'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['src/presentation/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/domain', '@/domain/**'],
              allowTypeImports: true,
              message:
                'Presentation may only import types from domain; import runtime behaviors from @/application/*.',
            },
            {
              group: ['@/infrastructure', '@/infrastructure/**'],
              message:
                'Presentation must not import infrastructure directly; use AppServicesContext or @/application/*.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/domain',
                '@/domain/**',
                '@/application',
                '@/application/**',
                '@/infrastructure',
                '@/infrastructure/**',
                '@/presentation',
                '@/presentation/**',
              ],
              message:
                'Shared utilities must remain pure and cannot import from higher layers.',
            },
          ],
        },
      ],
    },
  }
);
