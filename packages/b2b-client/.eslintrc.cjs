/* @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  extends: [
    '@bigcommerce/eslint-config/configs/backend',
    '@bigcommerce/eslint-config-catalyst/configs/base',
  ],
  rules: {
    '@typescript-eslint/no-var-requires': 'off',
    '@typescript-eslint/naming-convention': 'off',
    'no-console': ['error', { allow: ['error', 'info'] }],
  },
};