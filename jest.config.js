module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/test/setup.js'],
  moduleNameMapper: { '^@/assets/(.*)$': '<rootDir>/assets/$1', '^@/(.*)$': '<rootDir>/src/$1' },
  // Le premier test d'un fichier attend la compilation des modules : 5 s ne suffisent pas toujours sur GitHub.
  testTimeout: 20_000,
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
};
