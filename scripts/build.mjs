import { mkdirSync, rmSync, writeFileSync, copyFileSync, renameSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from './policy.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out=resolve(root,'dist');
const temp=resolve(root,'.dist-building');
try {
  // A failed validation must never leave a previous build available.
  rmSync(out,{recursive:true,force:true});
  rmSync(temp,{recursive:true,force:true});
  const config=validate(process.env);
  mkdirSync(resolve(temp,'vendor'),{recursive:true});
  copyFileSync(resolve(root,'index.html'),resolve(temp,'index.html'));
  copyFileSync(resolve(root,'connection-guard.js'),resolve(temp,'connection-guard.js'));
  for(const name of ['supabase-2.121.0.js','SUPABASE-LICENSE.txt']){
    copyFileSync(resolve(root,'vendor',name),resolve(temp,'vendor',name));
  }
  writeFileSync(resolve(temp,'runtime-config.js'),'window.PTC_BUILD_CONFIG = '+JSON.stringify(config)+';\n');
  renameSync(temp,out);
  console.log('PTC bridge: STAGING preview build OK. (key not logged)');
}catch(e){
  rmSync(temp,{recursive:true,force:true});
  rmSync(out,{recursive:true,force:true});
  console.error('PTC bridge: '+e.message);
  process.exitCode=1;
}
