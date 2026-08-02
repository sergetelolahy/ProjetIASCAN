const { spawnSync } = require('child_process');
const path = require('path');

const files = ['tests/ml-predict.test.js', 'tests/rules.test.js'];
for (const file of files) {
  const result = spawnSync(process.execPath, ['--test', path.resolve(file)], { stdio: 'inherit' });
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}
