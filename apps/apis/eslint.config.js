import { config as base } from '@repo/eslint-config/base';

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...base,
  {
    rules: {
      // Allow reading process.env for server-side configs
      'turbo/no-undeclared-env-vars': 'off',
    },
  },
];
