/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.ts'],
  testTimeout: 10000,
  setupFiles: ['<rootDir>/tests/helpers/worker-env.ts'],
  globalSetup: '<rootDir>/tests/helpers/global-setup.ts',
};
