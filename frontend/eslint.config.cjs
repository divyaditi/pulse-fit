const js = require('@eslint/js');

module.exports = [
  {
    ignores: [
      'coverage/**',
      'dist/**',
      '*.config.cjs',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      globals: {
        document: 'readonly',
      },
      sourceType: 'module',
    },
  },
];
