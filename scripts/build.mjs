import {mkdir,copyFile,readFile,writeFile,readdir,cp} from 'node:fs/promises';
const keys=['institutions','programmes','routes','awards','deadlines','sources'];
const data=Object.fromEntries(keys.map(k=>[k,[]]));
for(const file of (await readdir('data')).filter(f=>f.endsWith('.json')&&!f.startsWith('template'))){
 const batch=JSON.parse(await readFile(`data/${file}`,'utf8'));
 for(const key of keys)data[key].push(...(batch[key]||[]));
}
data.meta={schemaVersion:1,checked:data.sources.map(s=>s.checked).sort().at(-1)||null,description:'Official-source catalogue. Source checks do not establish every applicant’s eligibility.'};
await mkdir('dist',{recursive:true});
for(const file of await readdir('src'))await copyFile(`src/${file}`,`dist/${file}`);
await cp('public','dist',{recursive:true});
// Site icons and the web manifest live in public/ and must reach dist/ (index.html links them).
for(const file of ['favicon.ico','favicon.svg','apple-touch-icon.png','icon-192.png','icon-512.png','manifest.webmanifest'])await readFile(`dist/${file}`).catch(()=>{throw Error(`Missing dist/${file}: add it to public/`);});
await writeFile('dist/catalogue.json',JSON.stringify(data,null,2));
await copyFile('dist/catalogue.json','dist/catalogue-data.json');
console.log(`Built ${data.routes.length} routes / ${data.programmes.length} programmes.`);
