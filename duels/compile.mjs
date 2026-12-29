import fs from 'node:fs';
fs.mkdirSync('worker',{recursive:true});
import {execFileSync} from 'node:child_process';
const read=p=>fs.readFileSync(p,'utf8');
const sim=read('arena.js'),source='import * as T from "./three.js";\n'+sim+'\n'+read('graphics.js')+'\n'+read('client.js');
const js=execFileSync('esbuild',['--bundle','--minify','--format=iife','--legal-comments=inline'],{input:source,encoding:'utf8',maxBuffer:4000000});
const html=read('page.html').replace('/*GAME*/',()=>js)+'<!--'+read('license.txt')+'-->';
fs.writeFileSync('worker/index.js',sim+'\nconst HTML='+JSON.stringify(html)+';\n'+read('service.js'))
