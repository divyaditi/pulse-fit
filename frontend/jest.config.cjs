module.exports = {
  collectCoverage: true,
  coverageProvider: 'v8',
  moduleNameMapper: {
    '\\.(css)$': '<rootDir>/src/test/styleMock.cjs',
  },
  setupFilesAfterEnv: ['<rootDir>/src/test/setupTests.js'],
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.[jt]sx?$': 'babel-jest',
  },
};
