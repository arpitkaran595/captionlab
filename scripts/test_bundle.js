const { bundle } = require('../server/node_modules/@remotion/bundler');
const path = require('path');

async function testBundle() {
  console.log('[*] Bundling Remotion composition...');
  const entryPoint = path.resolve(__dirname, '../remotion/index.js');
  const bundleLocation = await bundle({
    entryPoint,
    webpackOverride: (config) => {
      config.resolve = config.resolve || {};
      config.resolve.modules = [
        path.resolve(__dirname, '../server/node_modules'),
        path.resolve(__dirname, '../client/node_modules'),
        'node_modules'
      ];
      return config;
    },
    onProgress: (p) => {
      console.log(`Bundle progress: ${p}%`);
    }
  });
  console.log('[OK] Bundled successfully to:', bundleLocation);
}

testBundle().catch((e) => {
  console.error('[FAILED]', e);
  process.exit(1);
});
