// Conformance tests run in Node through the React Native Jest preset (no device or simulator).
module.exports = {
  preset: '@react-native/jest-preset',
  testMatch: ['<rootDir>/test/**/*.test.tsx'],
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-svg|mdast-util-[a-z-]+|micromark[a-z-]*|decode-named-character-reference|unist-util-stringify-position|character-entities|devlop|ccount|escape-string-regexp|markdown-table|longest-streak|zwitch|unist-util-[a-z-]+)/)'],
};
