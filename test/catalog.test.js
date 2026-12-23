// Автоматизовані тести (node:test): бізнес-логіка каталогу, статична перевірка index.html
// та інтеграційна перевірка збирання артефакту. Додаткова функція варіанта 19 — тести 7–12.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { recipes, filterRecipes, sortByTime, applyView, formatMinutes } from '../src/catalog.js';

const run = promisify(execFile);
const srcDir = fileURLToPath(new URL('../src', import.meta.url));
const buildScript = fileURLToPath(new URL('../build.mjs', import.meta.url));

const titles = (items) => items.map((item) => item.title);
const minutes = (items) => items.map((item) => item.minutes);

test('1. Порожній запит повертає всі рецепти', () => {
  assert.equal(filterRecipes(recipes, '').length, 99);
});

test('2. Пошук ігнорує регістр і пробіли по краях запиту', () => {
  assert.equal(filterRecipes(recipes, ' БОРЩ ')[0].title, 'Борщ український');
});

test('3. Невідомий запит повертає порожній список', () => {
  assert.deepEqual(filterRecipes(recipes, 'xyz'), []);
});

test('4. Пошук знаходить частину назви', () => {
  assert.deepEqual(titles(filterRecipes(recipes, 'пиріг')), ['Яблучний пиріг']);
  assert.deepEqual(titles(filterRecipes(recipes, 'вареники')), ['Вареники з картоплею']);
});

test('5. Дані каталогу коректні: щонайменше шість записів, унікальні назви, час — додатне ціле', () => {
  assert.ok(recipes.length >= 6);
  assert.equal(new Set(titles(recipes)).size, recipes.length);
  for (const item of recipes) {
    assert.ok(typeof item.title === 'string' && item.title.length > 0);
    assert.ok(typeof item.category === 'string' && item.category.length > 0);
    assert.ok(Number.isInteger(item.minutes) && item.minutes > 0);
  }
});

test('6. Пошук не змінює вихідний масив', () => {
  const before = titles(recipes);
  const found = filterRecipes(recipes, 'с');
  assert.notEqual(found, recipes);
  assert.deepEqual(titles(recipes), before);
});

test('7. Сортування за часом за зростанням: від найшвидшого до найтривалішого', () => {
  const sorted = sortByTime(recipes, 'asc');
  assert.deepEqual(minutes(sorted), [15, 30, 30, 40, 45, 60, 75, 120]);
  assert.equal(sorted[0].title, 'Грецький салат');
  assert.equal(sorted.at(-1).title, 'Борщ український');
});

test('8. Сортування за часом за спаданням: від найтривалішого до найшвидшого', () => {
  const sorted = sortByTime(recipes, 'desc');
  assert.deepEqual(minutes(sorted), [120, 75, 60, 45, 40, 30, 30, 15]);
  assert.equal(sorted[0].title, 'Борщ український');
});

test('9. Однаковий час: порядок визначає назва в обох напрямках', () => {
  assert.deepEqual(titles(sortByTime(recipes, 'asc').slice(1, 3)), ['Млинці', 'Сирники']);
  assert.deepEqual(titles(sortByTime(recipes, 'desc').slice(5, 7)), ['Млинці', 'Сирники']);
});

test('10. Сортування не змінює вихідний масив і повертає новий', () => {
  const before = titles(recipes);
  const sorted = sortByTime(recipes, 'asc');
  assert.notEqual(sorted, recipes);
  assert.deepEqual(titles(recipes), before);
});

test('11. Невідомий напрямок сортування → RangeError', () => {
  assert.throws(() => sortByTime(recipes, 'up'), RangeError);
  assert.deepEqual(sortByTime([], 'asc'), []);
});

test('12. Пошук разом із сортуванням: applyView = filterRecipes + sortByTime', () => {
  assert.deepEqual(applyView(recipes, 'н', 'asc'), sortByTime(filterRecipes(recipes, 'н'), 'asc'));
  assert.deepEqual(applyView(recipes, '', 'none'), recipes);
  assert.deepEqual(titles(applyView(recipes, 'сирн', 'desc')), ['Сирники']);
});

test('13. Форматування часу: хвилини, години, години й хвилини; некоректне значення → RangeError', () => {
  assert.equal(formatMinutes(15), '15 хв');
  assert.equal(formatMinutes(60), '1 год');
  assert.equal(formatMinutes(90), '1 год 30 хв');
  assert.equal(formatMinutes(120), '2 год');
  for (const bad of [-1, 1.5, '10', NaN]) {
    assert.throws(() => formatMinutes(bad), RangeError);
  }
});

test('14. index.html використовує лише відносні URL (потрібно для GitHub Pages)', async () => {
  const html = await readFile(join(srcDir, 'index.html'), 'utf8');
  const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(links.sort(), ['./app.js', './style.css']);
  for (const link of links) {
    assert.ok(link.startsWith('./'), `Абсолютний URL: ${link}`);
  }
});

test('15. index.html містить елементи, які потрібні app.js', async () => {
  const html = await readFile(join(srcDir, 'index.html'), 'utf8');
  const app = await readFile(join(srcDir, 'app.js'), 'utf8');
  for (const id of ['search', 'sort', 'items', 'status', 'build']) {
    assert.ok(html.includes(`id="${id}"`), `У index.html немає #${id}`);
    assert.ok(app.includes(`'#${id}'`), `app.js не використовує #${id}`);
  }
  assert.match(html, /<option value="asc">/);
  assert.match(html, /<option value="desc">/);
});

test('16. Збирання створює dist з усіма файлами та build-info.json', async () => {
  const work = await mkdtemp(join(tmpdir(), 'recipes-build-'));
  try {
    await cp(srcDir, join(work, 'src'), { recursive: true });
    await run(process.execPath, [buildScript], {
      cwd: work,
      env: { ...process.env, GITHUB_SHA: 'abcdef1234567890' }
    });
    const files = (await readdir(join(work, 'dist'))).sort();
    assert.deepEqual(files, ['app.js', 'build-info.json', 'catalog.js', 'index.html', 'style.css']);
    const info = JSON.parse(await readFile(join(work, 'dist', 'build-info.json'), 'utf8'));
    assert.equal(info.commit, 'abcdef1');
    assert.ok(!Number.isNaN(Date.parse(info.builtAt)));
  } finally {
    await rm(work, { recursive: true, force: true });
  }
});
