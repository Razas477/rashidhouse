import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'functions/**/*', 'assets/**/*', 'public/**/*', 'data/**/*', '**/*.ts', '**/*.tsx', '**/*.js', '**/*.php', '**/*.sql'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
