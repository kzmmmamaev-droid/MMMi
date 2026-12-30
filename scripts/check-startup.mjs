import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const src=read('index.html'),main=read('dist/index.html'),legacy=read('dist/public/play.html'),fallback=read('public/play.html');
for(const html of [src,main,legacy,fallback]){
  assert(!html.includes('location.replace('),'No automatic entry-page redirect');
  assert(!html.includes('location.assign('));
}
assert(legacy.includes('<base href="../">'));
assert(legacy.includes('src="./assets/index-'));
assert(fallback.includes('src="./runtime/index-'));
assert(src.includes('runtime/entry.json'));
assert(src.includes('cache: "no-store"'));
const entry=JSON.parse(read('public/runtime/entry.json'));
for(const [kind,file] of Object.entries(entry)){
 assert(existsSync(new URL('public/runtime/'+file,root)));
 assert(existsSync(new URL('dist/assets/'+file,root)));
 assert(main.includes('./assets/'+file));
 assert(legacy.includes('./assets/'+file));
 assert(fallback.includes('./runtime/'+file));
}
console.log('Main, legacy and raw source-branch entry documents reference valid bundles without redirect loops.');
import {runInNewContext} from 'node:vm';
const body=src.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
async function boot(raw,ok){
 const appended=[],links=[];
 const loc=new URL('https://example.github.io/MMMi/?v=test');
 const startup={textContent:'',append:e=>links.push(e)};
 const context={location:loc,URL,setTimeout(){},document:{
   querySelector:()=>raw?{}:null,
   getElementById:()=>startup,
   createElement:tag=>({tag}),
   head:{prepend:e=>appended.push(e),append:e=>appended.push(e)},
 },fetch:async(url,opts)=>{
   assert.equal(url.href,'https://example.github.io/MMMi/public/runtime/entry.json');
   assert.equal(opts.cache,'no-store');
   return {ok,json:async()=>entry};
 }};
 runInNewContext(body,context);
 await new Promise(resolve=>setImmediate(resolve));
 return {appended,links};
}
const raw=await boot(true,true);
assert.deepEqual(raw.appended.map(e=>e.tag),['base','link','script']);
assert.equal(raw.appended[0].href,'https://example.github.io/MMMi/public/');
assert.equal(raw.appended[2].src,'https://example.github.io/MMMi/public/runtime/'+entry.js);
assert.equal((await boot(false,true)).appended.length,0);
const missing=await boot(true,false);
assert.equal(missing.appended.length,0);assert.equal(missing.links.length,1);
console.log('Raw boot loads its manifest and assets directly; failed manifest gives a manual link, never a redirect.');
