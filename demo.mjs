// Демонстраційні перевірки для скріншотів до звіту.
// npm run demo:catalog        — пошук і сортування за часом без браузера
// npm run demo:dist           — перевірка артефакту dist/ після npm run build
// npm run demo:smoke          — перевірка доступності сайту (за замовчуванням http://localhost:3000)
// npm run demo:smoke -- URL   — те саме для іншої адреси: контейнер Docker, GitHub Pages
import { readFile, readdir, stat } from 'node:fs/promises';
import { applyView, formatMinutes, recipes } from './src/catalog.js';

const mode = process.argv[2] ?? 'catalog';

function printRecipes(items) {
  if (items.length === 0) {
    console.log('   (нічого не знайдено)');
    return;
  }
  items.forEach((item, index) => {
    console.log(
      `${String(index + 1).padStart(2)}. ${item.title.padEnd(22)}${item.category.padEnd(15)}` +
      `${String(item.minutes).padStart(3)} хв (${formatMinutes(item.minutes)})`
    );
  });
}

function demoCatalog() {
  console.log('=== Каталог рецептів: пошук і сортування за часом ===');
  console.log(`Записів у каталозі: ${recipes.length}`);

  const scenarios = [
    ['1. Усі рецепти (порядок за замовчуванням)', '', 'none'],
    ['2. Пошук " ВАРЕНИКИ " (регістр і пробіли ігноруються)', ' ВАРЕНИКИ ', 'none'],
    ['3. Сортування за часом: спочатку швидкі (asc)', '', 'asc'],
    ['4. Сортування за часом: спочатку тривалі (desc)', '', 'desc'],
    ['5. Пошук "н" разом із сортуванням asc', 'н', 'asc'],
    ['6. Пошук "xyz" (збігів немає)', 'xyz', 'none']
  ];

  for (const [title, query, order] of scenarios) {
    const found = applyView(recipes, query, order);
    console.log(`\n--- ${title}`);
    printRecipes(found);
    console.log(`    Знайдено: ${found.length}`);
  }
}

async function demoDist() {
  console.log('=== Перевірка артефакту dist/ ===');
  let failed = 0;
  const check = (ok, text) => {
    if (!ok) failed += 1;
    console.log(`${ok ? '[OK]  ' : '[FAIL]'} ${text}`);
  };

  let files = [];
  try {
    files = await readdir('dist');
  } catch {
    console.log('[FAIL] Каталог dist/ не знайдено. Спочатку виконайте: npm run build');
    process.exit(1);
  }

  for (const name of ['index.html', 'app.js', 'catalog.js', 'style.css', 'build-info.json']) {
    const present = files.includes(name);
    const size = present ? (await stat(`dist/${name}`)).size : 0;
    check(present, `dist/${name}${present ? ` (${size} байт)` : ' відсутній'}`);
  }

  if (files.includes('index.html')) {
    const html = await readFile('dist/index.html', 'utf8');
    const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
    const absolute = links.filter((link) => /^(\/|[a-z]+:)/i.test(link));
    check(absolute.length === 0, `index.html використовує лише відносні URL (${links.join(', ')})`);
    const missing = links.filter((link) => !files.includes(link.replace('./', '')));
    check(missing.length === 0, 'Усі файли, на які посилається index.html, є в dist/');
  }

  if (files.includes('build-info.json')) {
    const info = JSON.parse(await readFile('dist/build-info.json', 'utf8'));
    check(Boolean(info.commit && info.builtAt), `build-info.json: commit=${info.commit}, builtAt=${info.builtAt}`);
  }

  console.log(failed === 0 ? '\nРезультат: усі перевірки пройдено' : `\nРезультат: помилок — ${failed}`);
  process.exit(failed === 0 ? 0 : 1);
}

async function demoSmoke() {
  const target = process.argv[3] ?? process.env.SITE_URL ?? 'http://localhost:3000';
  console.log(`=== Перевірка доступності сайту: ${target} ===`);
  let failed = 0;

  async function get(url, expectedType, expectedText) {
    const started = performance.now();
    const response = await fetch(url);
    const body = await response.text();
    const type = response.headers.get('content-type') ?? '';
    const ok = response.ok && type.includes(expectedType) && (!expectedText || body.includes(expectedText));
    if (!ok) failed += 1;
    const ms = Math.round(performance.now() - started);
    console.log(`${ok ? '[OK]  ' : '[FAIL]'} GET ${url} -> ${response.status} ${type.split(';')[0]}, ${body.length} символів, ${ms} мс`);
    return response;
  }

  try {
    const root = await get(target, 'text/html', 'Каталог рецептів');
    const server = root.headers.get('server');
    if (server) console.log(`       Server: ${server}`);
    // Ресурси розв’язуємо відносно фактичної адреси сторінки: так перевіряється,
    // що відносні URL працюють і в підкаталозі (GitHub Pages).
    const base = root.url.endsWith('/') ? root.url : `${root.url}/`;
    await get(new URL('app.js', base).href, 'javascript');
    await get(new URL('catalog.js', base).href, 'javascript');
    await get(new URL('style.css', base).href, 'text/css');
    await get(new URL('build-info.json', base).href, 'json', 'commit');
  } catch (error) {
    console.log(`[FAIL] Сайт недоступний: ${error.cause?.code ?? error.message}`);
    failed += 1;
  }

  console.log(failed === 0 ? '\nРезультат: сайт доступний' : `\nРезультат: помилок — ${failed}`);
  process.exit(failed === 0 ? 0 : 1);
}

const modes = { catalog: demoCatalog, dist: demoDist, smoke: demoSmoke };
if (!modes[mode]) {
  console.error(`Невідомий режим "${mode}". Доступні: ${Object.keys(modes).join(', ')}`);
  process.exit(1);
}
await modes[mode]();
