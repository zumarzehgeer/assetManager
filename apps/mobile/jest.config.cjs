/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/src/test/setup.ts'],
  testMatch: [
    '<rootDir>/src/**/*.test.ts?(x)',
    '<rootDir>/plugins/**/*.test.js',
    '<rootDir>/release/**/*.test.js',
  ],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@asset-manager/.*)',
  ],
  moduleNameMapper: {
    // Under Jest, lucide's "react-native" export points at an .mjs file Jest can't load.
    // Its CommonJS build is the same icons.
    '^lucide-react-native$': require.resolve('lucide-react-native'),
  },
};
