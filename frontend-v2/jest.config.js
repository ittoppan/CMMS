const nextJest = require("next/jest");

const createJestConfig = nextJest({ dir: "./" });

const config = {
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  testEnvironment: "jest-environment-jsdom",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@ant-design/icons$": "<rootDir>/src/__mocks__/antd-icons.js",
  },
  testMatch: ["**/__tests__/**/*.{ts,tsx}", "**/*.{test,spec}.{ts,tsx}"],
  transformIgnorePatterns: [
    "node_modules/(?!(@ant-design|antd|@rc-component|rc-|@babel)/)"
  ],
};

module.exports = createJestConfig(config);
