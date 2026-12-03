const { importSnapshot } = require('../services/dbService');

const [file] = process.argv.slice(2);
if (!file) {
  console.error('Usage: npm run db:import -- /path/to/db.json');
  process.exitCode = 1;
} else {
  importSnapshot(file).then(imported => {
    if (!imported) {
      console.error('MongoDB already contains SnakeByte data; nothing was overwritten.');
      process.exitCode = 1;
      return;
    }
    console.log('Imported the SnakeByte database snapshot.');
  }).catch(error => {
    if (error instanceof SyntaxError || typeof error.code === 'string') {
      console.error('Could not read the input JSON snapshot; check its path and format.');
    } else {
      console.error(error.message);
    }
    process.exitCode = 1;
  });
}
