// Create the static fallback for GitHub Pages' branch-based source deployment.
// Run after updating the game. Assets already live under public/assets and
// stay there; only Vite's hashed JS, CSS and WASM bundles are duplicated.
import {cpSync,existsSync,mkdirSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const root=new URL('../',import.meta.url);
const dist=new URL('dist/',root),pub=new URL('public/',root);
const runtime=new URL('runtime/',pub);
rmSync(runtime,{recursive:true,force:true});
rmSync(new URL('play.html',pub),{force:true});
execFileSync('npm',['run','build'],{cwd:root,stdio:'inherit'});
mkdirSync(runtime,{recursive:true});
for(const f of readdirSync(new URL('assets/',dist),{withFileTypes:true})){
  if(f.isFile()&&/\.(?:js|css|wasm)$/.test(f.name))
    cpSync(new URL('assets/'+f.name,dist),new URL(f.name,runtime));
}
let html=readFileSync(new URL('index.html',dist),'utf8').replace(/((?:src|href)=")\.\/assets\//g,'$1./runtime/');
if(!html.includes('src="./runtime/index-')||/<script[^>]+src="\/src\/main\.tsx"/.test(html))throw Error('Missing built game entry');
for(const m of html.matchAll(/(?:src|href)="\.\/runtime\/([^"]+)"/g))if(!existsSync(new URL(m[1],runtime)))throw Error('Missing runtime '+m[1]);
writeFileSync(new URL('play.html',pub),html);
const js=html.match(/src="\.\/runtime\/(index-[\w-]+\.js)"/)?.[1];
const css=html.match(/href="\.\/runtime\/(index-[\w-]+\.css)"/)?.[1];
if(!js||!css)throw Error('Missing source-branch entry files');
writeFileSync(new URL('entry.json',runtime),JSON.stringify({js,css})+'\n');
console.log('Static Pages fallback written to public/play.html and public/runtime.');
