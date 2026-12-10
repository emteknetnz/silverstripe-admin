const { jest: baseConfig } = require('./package.json');

module.exports = {
  ...baseConfig,
  testMatch: [...baseConfig.testMatch, '**/tests/**/*-test19.js'],
  moduleNameMapper: {
    '^react$': '<rootDir>/node_modules/react-19',
    '^react/(.*)$': '<rootDir>/node_modules/react-19/$1',
    '^react-dom$': '<rootDir>/node_modules/react-dom-19',
    '^react-dom/(.*)$': '<rootDir>/node_modules/react-dom-19/$1',
  },
};
