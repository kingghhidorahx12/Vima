// Prepare a new Railway upload outside the repository, without mobile bundles or local state.
const fs = require('node:fs');
const path = require('node:path');
const { stripTypeScriptTypes, isBuiltin } = require('node:module');
const ts = require('typescript');
const output = path.resolve(process.argv[2] || '.');
const lock = JSON.parse(fs.readFileSync('package-lock.json','utf8'));
const dependencies = { pg:lock.packages[''].dependencies.pg, jose:lock.packages[''].dependencies.jose };
const manifest = {name:'vima-gateway',version:lock.version,private:true,type:'module',
  engines:lock.packages[''].engines,dependencies,scripts:{start:'node --experimental-strip-types gateway/main.ts'}};
const packages = {'':manifest};
function include(name) {
  const key = 'node_modules/'+name;
  if (packages[key]) return;
  const entry = lock.packages[key];
  if (!entry?.integrity || entry.dev || entry.hasInstallScript) throw Error('Check dependency '+name);
  packages[key] = entry;
  for (const child of Object.keys({...entry.dependencies,...entry.optionalDependencies})) include(child);
}
Object.keys(dependencies).forEach(include);
const files = new Set(['railway.json','gateway/supabase-root.crt','gateway/data/atlacomulco-road-hierarchy.json']);
function visit(file) {
  if (files.has(file)) return;
  if (!/^(gateway|src|scripts)\/[\w./-]+\.(ts|cjs)$/.test(file) || !fs.lstatSync(file).isFile()) throw Error(file);
  files.add(file);
  const text = fs.readFileSync(file,'utf8');
  const source = file.endsWith('.ts') ? stripTypeScriptTypes(text) : text;
  for (const {fileName:spec} of ts.preProcessFile(source,true,true).importedFiles) {
    if (isBuiltin(spec) || Object.hasOwn(dependencies,spec)) continue;
    if (!spec.startsWith('.')) throw Error('Check import '+spec);
    visit(path.posix.join(path.posix.dirname(file),spec));
  }
}
['gateway/main.ts','scripts/driver-admin.cjs','scripts/rehearse-recovery.ts'].forEach(visit);
fs.mkdirSync(output);
for (const file of files) {
  const dest = path.join(output,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(file,dest,fs.constants.COPYFILE_EXCL);
}
for (const [name,value] of Object.entries({'package.json':manifest,'package-lock.json':{
  name:manifest.name,version:manifest.version,lockfileVersion:3,requires:true,packages,
}})) fs.writeFileSync(path.join(output,name),JSON.stringify(value,null,2)+'\n',{flag:'wx'});
console.log(files.size+' files, '+(Object.keys(packages).length-1)+' dependencies');
