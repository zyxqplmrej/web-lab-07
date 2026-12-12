import { rm, mkdir, cp, writeFile } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('src', 'dist', { recursive: true });

// У GitHub Actions змінна GITHUB_SHA містить повний хеш коміту; локально — «local».
const info = {
  commit: (process.env.GITHUB_SHA ?? 'local').slice(0, 7),
  builtAt: new Date().toISOString()
};
await writeFile('dist/build-info.json', `${JSON.stringify(info, null, 2)}\n`);

console.log('Build ready: dist/');
console.log(`Build info: commit ${info.commit}, ${info.builtAt}`);
