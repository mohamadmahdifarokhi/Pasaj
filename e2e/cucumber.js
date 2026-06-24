// Cucumber configuration for Pasaj e2e tests.
module.exports = {
  default: {
    requireModule: ['ts-node/register'],
    require: ['support/**/*.ts', 'steps/**/*.ts'],
    paths: ['features/**/*.feature'],
    format: [
      'progress-bar',
      'html:reports/report.html',
      'json:reports/report.json',
      'summary',
    ],
    formatOptions: { snippetInterface: 'async-await' },
    retry: process.env.CI ? 1 : 0,
    timeout: 60000,
  },
};
