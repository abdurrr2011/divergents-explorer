import { cp, copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';

const keys = ['institutions', 'programmes', 'routes', 'awards', 'deadlines', 'sources'];
const data = Object.fromEntries(keys.map(key => [key, []]));
const files = (await readdir('data')).filter(file => file.endsWith('.json') && !file.startsWith('template'));
for (const file of files) {
  const batch = JSON.parse(await readFile(`data/${file}`, 'utf8'));
  for (const key of keys) data[key].push(...(batch[key] || []));
}
data.meta = {
  schemaVersion: 1,
  checked: data.sources.map(source => source.checked).sort().at(-1) || null,
  description: 'Official-source catalogue. Source checks do not establish every applicant’s eligibility.',
};

await mkdir('work', { recursive: true });
const output = await mkdtemp('work/dist-');
try {
  for (const file of await readdir('src')) await copyFile(`src/${file}`, `${output}/${file}`);
  await cp('public', output, { recursive: true });

  const required = ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
  for (const file of required) {
    await readFile(`${output}/${file}`).catch(() => {
      throw Error(`Missing dist/${file}: add it to public/`);
    });
  }

  await writeFile(`${output}/catalogue.json`, JSON.stringify(data, null, 2));
  await copyFile(`${output}/catalogue.json`, `${output}/catalogue-data.json`);
  await rm('dist', { recursive: true, force: true });
  await rename(output, 'dist');
} finally {
  await rm(output, { recursive: true, force: true });
}
console.log(`Built ${data.routes.length} routes / ${data.programmes.length} programmes.`);
