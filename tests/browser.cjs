// Optional browser QA. Requires Playwright locally. All database responses synthetic.
// No real project requests: every HTTP request except the local file server is intercepted,
// and all WebSockets are routed without forwarding to server.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {spawnSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const staging='https://jiqxozpdprqlhwdvicnr.supabase.co';
const fakeKey='sb_publishable_TEST_ONLY_NOT_A_REAL_KEY_1234567890';
const env={...process.env,VERCEL:'1',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature',APP_ENV:'staging',SUPABASE_URL:staging,SUPABASE_ANON_KEY:fakeKey};
const blank={counts:{PTC:8},sessions:{},history:[],outlet:'PTC',reservations:[],waitlist:[],audit:[]};
let state=JSON.parse(JSON.stringify(blank)),revision=100, rpcCalls=0, rejected=0, blockCount=0, result=[];
const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'synthetic@example.invalid',app_metadata:{},user_metadata:{},created_at:'2020-01-01T00:00:00Z'};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const token=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:user.id,aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})+'.fake';
const session={access_token:token,refresh_token:'synthetic-refresh',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};
let server,browser,origin;
function ok(name){result.push(name);console.log('PASS '+name)}
function response(res,code,data,type='text/plain'){res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)}
async function context(){
 const c=await browser.newContext({timezoneId:'Asia/Jakarta',viewport:{width:1280,height:800},serviceWorkers:'block'});
 const seen=[],errors=[];
 await c.routeWebSocket('**/*',ws=>{ws.onMessage(()=>{});});
 await c.route('**/*',async r=>{
   const url=r.request().url(); if(url.startsWith(origin+'/'))return r.continue();
   seen.push(url);
   if(!url.startsWith(staging+'/')){blockCount++;return r.abort();}
   const u=new URL(url), req=r.request();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS','content-type':'application/json'};
   if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
   assert.equal(req.headers()['apikey'],fakeKey,'wrong synthetic key');
   if(u.pathname==='/auth/v1/token')return r.fulfill({status:200,headers,body:JSON.stringify(session)});
   if(u.pathname==='/auth/v1/user')return r.fulfill({status:200,headers,body:JSON.stringify(user)});
   if(u.pathname==='/auth/v1/logout')return r.fulfill({status:204,headers});
   if(req.headers()['authorization']!=='Bearer '+token)return r.fulfill({status:403,headers,body:JSON.stringify({message:'Unauthorized fixture'})});
   if(u.pathname==='/rest/v1/ptc_pilot_state')return r.fulfill({status:200,headers,body:JSON.stringify({revision,state})});
   if(u.pathname==='/rest/v1/rpc/ptc_pilot_save_v085'){
     rpcCalls++;
     const p=req.postDataJSON();
     if(p.expected_revision!==revision){rejected++;return r.fulfill({status:200,headers,body:'null'});}
     state=p.new_state;revision++;
     return r.fulfill({status:200,headers,body:JSON.stringify(revision)});
   }
   throw Error('Unexpected synthetic URL path: '+u.pathname);
 });
 const page=await c.newPage();page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 return {c,page,seen,errors};
}
async function login(page){
 await page.locator('#cloudLogin input[name=email]').fill('synthetic@example.invalid');
 await page.locator('#cloudLogin input[name=password]').fill('synthetic-only-password');
 await page.locator('#cloudLogin button').click();
 await page.waitForFunction(()=>cloudReady&&document.querySelector('#cloudLogin').parentElement.style.display==='none');
}
(async()=>{
 const build=spawnSync(process.execPath,['scripts/build.mjs'],{cwd:root,env,encoding:'utf8'});assert.equal(build.status,0,build.stderr);
 server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),parts=u.pathname.split('/').filter(Boolean);
  const mode=parts.shift();if(!['raw','dist','wrong-url','wrong-key','missing-guard'].includes(mode))return response(res,404,'not found');
  const file=parts.join('/')||'index.html';
  if(file==='runtime-config.js' && ['wrong-url','wrong-key'].includes(mode)){
    const cfg={version:1,environment:'staging',url:mode==='wrong-url'?'https://yifmmwsawjioftvgidrj.supabase.co':staging,key:mode==='wrong-key'?'sb_secret_FAKE':fakeKey};
    return response(res,200,'window.PTC_BUILD_CONFIG='+JSON.stringify(cfg),'application/javascript');
  }
  if(mode==='missing-guard'&&file==='connection-guard.js')return response(res,404,'not found');
  if(!['index.html','runtime-config.js','connection-guard.js','vendor/supabase-2.121.0.js','vendor/SUPABASE-LICENSE.txt'].includes(file))return response(res,404,'not found');
  const fp=path.join(root,mode==='raw'?'':'dist',file);
  try{return response(res,200,fs.readFileSync(fp),file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'application/javascript':'text/plain');}
  catch{return response(res,404,'not found')}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
 for(const mode of ['raw','wrong-url','wrong-key','missing-guard']){
   const ctx=await context();
   await ctx.page.goto(origin+'/'+mode+'/');
   await ctx.page.waitForTimeout(350);
   assert.match(await ctx.page.locator('body').innerText(),/diblokir/i);
   assert.equal(await ctx.page.locator('#cloudLogin').count(),0);
   assert.equal(ctx.seen.length,0);
   ok(mode+' blocks login and causes zero external HTTP requests');
   await ctx.c.close();
 }
 const a=await context();await a.page.goto(origin+'/dist/');
 await a.page.waitForSelector('#cloudLogin');assert.match(await a.page.locator('#cloudLogin').innerText(),/STAGING/);
 assert.equal(a.seen.length,0);ok('valid staged build renders login without querying database before auth');
 const blocked=await a.page.evaluate(async()=>{try{await fetch('https://yifmmwsawjioftvgidrj.supabase.co/ptc-bridge-csp-test');return false}catch{return true}});
 assert.equal(blocked,true);assert.equal(a.seen.length,0);ok('browser CSP blocks production destination before network');
 for(const width of [360,768,1366]){
   await a.page.setViewportSize({width,height:800});
   const box=await a.page.locator('#cloudLogin').boundingBox();
   assert(box.x>=0&&box.x+box.width<=width+1&&box.width>200);
 }
 ok('staging login fits 360, 768 and 1366 px viewports');
 await a.page.setViewportSize({width:1280,height:800});
 await login(a.page);assert.equal(await a.page.locator('#floor .desk').count(),8);assert(a.seen.some(x=>x.includes('/rest/v1/ptc_pilot_state')));
 ok('real bundled SDK authenticates with synthetic responses and renders 8 tables');
 await a.page.locator('[data-auto="60"]').click();await a.page.waitForFunction(()=>!cloudBusy&&rev===101);
 assert.equal(rpcCalls,1);assert.equal(Object.keys(state.sessions).length,1);
 assert.equal(Object.values(state.sessions)[0].initialDuration,60);
 ok('legacy quick-start 60 minutes sends v085 RPC revision and preserves shape');
 const b=await context();await b.page.goto(origin+'/dist/');await login(b.page);
 assert.equal(await b.page.evaluate(()=>rev),101);assert.equal(await b.page.evaluate(()=>Object.keys(db.sessions).length),1);
 ok('second browser loads saved synthetic state');
 // Deliberately give second browser a stale revision; server fixture simulates CAS rejection.
 await b.page.evaluate(()=>{rev=100;startWalkinCore(2,60);return cloudSave()});
 await b.page.waitForFunction(()=>!cloudBusy&&rev===101);
 assert.equal(rejected,1);assert.equal(Object.keys(state.sessions).length,1);
 ok('stale revision rejected in simulated CAS; original state restored');
 assert.equal(a.errors.length,0,a.errors.join('\n'));assert.equal(b.errors.length,0,b.errors.join('\n'));
 assert.equal(blockCount,0);assert([...a.seen,...b.seen].every(u=>u.startsWith(staging+'/')));
 ok('no production/CDN HTTP requests, no unexpected JS errors');
 await a.c.close();await b.c.close();
 console.log('TOTAL '+result.length+' / '+result.length+' PASS (mocked network, no live DB)');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
 if(browser)await browser.close();
 if(server)await new Promise(r=>server.close(r));
 fs.rmSync(path.join(root,'dist'),{force:true,recursive:true});
});
