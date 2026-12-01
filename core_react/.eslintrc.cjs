/* eslint-env node */
module.exports = {
	root: true,
	parser: '@typescript-eslint/parser',
	plugins: ['@typescript-eslint', 'react', 'react-hooks', 'import'],
	extends: [
		'eslint:recommended',
		'plugin:react/recommended',
		'plugin:react-hooks/recommended',
		'plugin:@typescript-eslint/recommended',
		'prettier',
	],
	settings: {
		react: { version: 'detect' },
		'import/resolver': {
			node: {
				extensions: ['.js', '.jsx', '.ts', '.tsx'],
			},
			typescript: {
				alwaysTryTypes: true,
				project: ['./tsconfig.json'],
			},
		},
	},
	env: {
		browser: true,
		es2021: true,
		node: true,
	},
	rules: {
		'react/react-in-jsx-scope': 'off',
		'import/order': [
			'error',
			{
				'groups': ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
				'alphabetize': { 'order': 'asc', 'caseInsensitive': true },
				'newlines-between': 'always',
			},
		],
	},
};

