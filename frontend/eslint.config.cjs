const js = require('@eslint/js');

module.exports = [
  {
    ignores: [
      'dist/**',
      'coverage/**',
      '*.config.cjs',
      'src/test/styleMock.cjs',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2024,
      globals: {
        document: 'readonly',
        expect: 'readonly',
        fetch: 'readonly',
        jest: 'readonly',
        test: 'readonly',
        window: 'readonly',
      },
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      sourceType: 'module',
    },
    rules: {
      'no-unused-vars': ['error', {
        varsIgnorePattern: '^[A-Z]',
      }],
    },
  },
];
