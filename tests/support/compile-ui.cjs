const fs = require('node:fs');
const { transformSync } = require('@babel/core');

// Only reuse identical compiled source within this test process. Each renderer
// still creates its own module graph, hooks, stores and native doubles.
const compiled = new Map();
module.exports = function compileUI(filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const previous = compiled.get(filename);
  if (previous?.source === source) return previous.code;
  const { code } = transformSync(source, {
    filename, configFile: false, babelrc: false,
    presets: [['@babel/preset-typescript', { allExtensions: true, isTSX: filename.endsWith('.tsx') }]],
    plugins: [['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }], '@babel/plugin-transform-modules-commonjs'],
  });
  compiled.set(filename, { source, code });
  return code;
};
