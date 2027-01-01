import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { STAGING_URL, validate } from '../scripts/policy.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const valid={VERCEL:'1',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature',APP_ENV:'staging',SUPABASE_URL:STAGING_URL,SUPABASE_ANON_KEY:'sb_publishable_TEST_ONLY_NOT_A_REAL_KEY_1234567890'};
const prod='https://yifmmwsawjioftvgidrj.supabase.co';
const changed=(patch)=>({...valid,...patch});
const build=(env)=>spawnSync(process.execPath,['scripts/build.mjs'],{cwd:root,env:{...env,PATH:process.env.PATH},encoding:'utf8'});
test('valid preview (synthetic key): output allowlist, raw source inert and no key in build log',()=>{
  const r=build(valid);assert.equal(r.status,0,r.stderr);
  assert.deepEqual(readdirSync(resolve(root,'dist')).sort(),['connection-guard.js','index.html','runtime-config.js','vendor']);
  assert.deepEqual(readdirSync(resolve(root,'dist/vendor')).sort(),['SUPABASE-LICENSE.txt','supabase-2.121.0.js']);
  const runtime=readFileSync(resolve(root,'dist/runtime-config.js'),'utf8');
  assert(runtime.includes(valid.SUPABASE_ANON_KEY));assert(!r.stdout.includes(valid.SUPABASE_ANON_KEY));
  const html=readFileSync(resolve(root,'dist/index.html'),'utf8');
  assert(!html.includes(prod));assert(!html.includes('cdn.jsdelivr.net'));
  assert.match(html,/connect-src https:\/\/jiqxozpdprqlhwdvicnr\.supabase\.co wss:\/\/jiqxozpdprqlhwdvicnr\.supabase\.co/);
  assert.match(readFileSync(resolve(root,'runtime-config.js'),'utf8'),/PTC_BUILD_CONFIG = null/);
  assert.equal(validate(valid).environment,'staging');
});
for (const [name,patch] of Object.entries({
 'reject production build':{VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',APP_ENV:'production',SUPABASE_URL:prod},
 'reject main as preview':{VERCEL_GIT_COMMIT_REF:'main'},
 'reject feature/v1.0.0':{VERCEL_GIT_COMMIT_REF:'feature/v1.0.0'},
 'reject missing branch':{VERCEL_GIT_COMMIT_REF:''},
 'reject non Vercel build':{VERCEL:''},
 'reject missing Vercel environment':{VERCEL_ENV:''},
 'reject production URL on preview':{SUPABASE_URL:prod},
 'reject missing URL':{SUPABASE_URL:''},
 'reject alternate domain':{SUPABASE_URL:'https://example.invalid'},
 'reject spoofed host':{SUPABASE_URL:STAGING_URL+'.example.invalid'},
 'reject URL path':{SUPABASE_URL:STAGING_URL+'/rest/v1'},
 'reject unknown APP_ENV':{APP_ENV:'prod'},
 'reject missing APP_ENV':{APP_ENV:''},
 'reject missing key':{SUPABASE_ANON_KEY:''},
 'reject secret':{SUPABASE_ANON_KEY:'sb_secret_TEST_ONLY_NOT_A_REAL_KEY_1234567890'},
 'reject legacy JWT':{SUPABASE_ANON_KEY:'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.fake'},
 'reject key injection':{SUPABASE_ANON_KEY:'sb_publishable_TESTONLY1234567890";alert(1)'},
 'reject leading key whitespace':{SUPABASE_ANON_KEY:' '+valid.SUPABASE_ANON_KEY},
})){
 test(name+' and clear stale output',()=>{
  assert.equal(build(valid).status,0);
  assert.throws(()=>validate(changed(patch)));
  let r=build(changed(patch));assert.equal(r.status,1,r.stdout);
  assert.equal(existsSync(resolve(root,'dist')),false);
  assert.equal(existsSync(resolve(root,'.dist-building')),false);
  assert(!r.stderr.includes(valid.SUPABASE_ANON_KEY));
 });
}
test('clean after tests',()=>{rmSync(resolve(root,'dist'),{recursive:true,force:true})});
