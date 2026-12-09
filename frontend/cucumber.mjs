export default {
  paths: ['tests/features/**/*.feature'],
  import: ['tests/support/**/*.mjs'],
  format: ['progress', 'html:test-results/cucumber.html', 'json:test-results/cucumber.json'],
  parallel: 0,
};
