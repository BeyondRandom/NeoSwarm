const { Codex } = require('./codex.cjs');
const client = new Codex();
(async () => {
  try {
    const result = await client.call('thread/list', {
      limit: 1, currentAccountOnly: true, useStateDbOnly: true
    });
    process.exitCode = Array.isArray(result.data) ? 0 : 3;
  } catch {
    process.exitCode = 3;
  } finally {
    client.stop();
  }
})();
