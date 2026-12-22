const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

const noDatabase = {
  patterns: [
    { group: ['expo-sqlite', 'expo-sqlite/*'], message: "SQLite n'est accessible que depuis src/database et src/services/library." },
    { group: ['@/database/*', '!@/database/repositories'], allowTypeImports: true, message: 'Passer par un service du conteneur.' },
  ],
};

module.exports = defineConfig([
  expo,
  { ignores: ['android/*', 'ios/*', 'dist/*', '.expo/*'] },
  {
    files: ['src/app/**', 'src/components/**', 'src/features/*/ui/**'],
    rules: { '@typescript-eslint/no-restricted-imports': ['error', noDatabase] },
  },
]);
