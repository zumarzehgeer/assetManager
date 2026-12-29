// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Architecture boundaries (docs/ARCHITECTURE.md). Imports only point "down":
 *   app (routes) → shell, dev, features → ui → theme → packages
 *   app, dev, features → db, lib → packages
 * Anything outside a folder uses its public index ('@/ui', '@/features/home'), never a file inside it.
 */
const noDeepImports = {
  group: ['@/db/*', '@/lib/*', '@/ui/*', '@/theme/*', '@/shell/*', '@/features/*/*'],
  message: "Import from the folder's public index instead, e.g. '@/ui' or '@/features/home'.",
};
const restrict = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns: [noDeepImports, ...patterns] }],
});
const upward = (names, why) => ({
  group: names.flatMap((n) => [n, `${n}/*`]),
  message: why,
});

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/.expo/**',
      '**/android/**',
      '**/ios/**',
      '**/expo-env.d.ts',
      '**/db/migrations/**', // written by drizzle-kit
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  // React rules for the phone app.
  {
    files: ['apps/mobile/**/*.{ts,tsx}'],
    ...reactHooks.configs.flat.recommended,
  },
  // Boundaries inside the phone app.
  {
    files: ['apps/mobile/src/**/*.{ts,tsx}'],
    rules: restrict(),
  },
  {
    files: ['apps/mobile/src/dev/**/*.{ts,tsx}'],
    rules: restrict(
      upward(['@/app', '@/shell'], 'Dev screens must not depend on routes or the app shell.'),
    ),
  },
  {
    files: ['apps/mobile/src/features/**/*.{ts,tsx}'],
    rules: restrict(
      upward(
        ['@/app', '@/dev', '@/shell'],
        'Features must not depend on routes, dev screens or the app shell.',
      ),
    ),
  },
  {
    files: ['apps/mobile/src/shell/**/*.{ts,tsx}'],
    rules: restrict(
      upward(
        ['@/app', '@/db', '@/dev', '@/features', '@/lib', '@/ui'],
        'The shell wires fonts and navigation only; it sits beside the routes.',
      ),
    ),
  },
  {
    files: ['apps/mobile/src/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'expo-router', message: 'UI components must not know about navigation.' },
          ],
          patterns: [
            noDeepImports,
            upward(
              ['@/app', '@/db', '@/dev', '@/features', '@/lib', '@/shell'],
              'The design system must not depend on screens, features or the app shell.',
            ),
          ],
        },
      ],
    },
  },
  {
    files: ['apps/mobile/src/theme/**/*.{ts,tsx}'],
    rules: restrict(
      upward(
        ['@/app', '@/db', '@/dev', '@/features', '@/lib', '@/shell', '@/ui'],
        'The theme is the bottom layer of the app.',
      ),
    ),
  },
  {
    files: ['apps/mobile/src/db/**/*.{ts,tsx}'],
    rules: restrict(
      upward(
        ['@/app', '@/dev', '@/features', '@/lib', '@/shell', '@/theme', '@/ui'],
        'The database layer knows nothing about screens or design.',
      ),
    ),
  },
  {
    files: ['apps/mobile/src/lib/**/*.{ts,tsx}'],
    rules: restrict(
      upward(
        ['@/app', '@/db', '@/dev', '@/features', '@/shell', '@/theme', '@/ui'],
        'Helpers in lib/ use only the packages.',
      ),
    ),
  },
  // Shared packages are plain TypeScript: no React, no Expo, nothing from the app.
  {
    files: ['packages/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-native',
                'react-native-*',
                'expo',
                'expo-*',
                '@expo/*',
                '@/*',
              ],
              message: 'Shared packages must run anywhere (app, API, tests): no React or Expo.',
            },
          ],
        },
      ],
    },
  },
  // CommonJS config files (jest.config.cjs and similar).
  {
    files: [
      '**/*.cjs',
      '**/babel.config.js',
      '**/metro.config.js',
      '**/plugins/*.js',
      '**/release/*.js',
    ],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  // Turns off rules that would fight with Prettier; keep it last.
  prettier,
);
