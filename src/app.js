import { recipes, applyView, formatMinutes } from './catalog.js';

const searchInput = document.querySelector('#search');
const sortSelect = document.querySelector('#sort');
const list = document.querySelector('#items');
const status = document.querySelector('#status');
const buildInfo = document.querySelector('#build');

const orderLabels = {
  none: 'без сортування',
  asc: 'спочатку швидкі',
  desc: 'спочатку тривалі'
};

// Список оновлюється через textContent, тому недовірений HTML не вставляється.
function render() {
  const found = applyView(recipes, searchInput.value, sortSelect.value);
  list.replaceChildren();
  for (const item of found) {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = item.title;
    const meta = document.createElement('span');
    meta.textContent = `${item.category} · ${formatMinutes(item.minutes)}`;
    li.append(title, meta);
    list.append(li);
  }
  status.textContent = `Знайдено: ${found.length} · Сортування: ${orderLabels[sortSelect.value]}`;
}

// build-info.json створює build.mjs: за ним видно, з якого коміту зібрано сторінку.
async function showBuildInfo() {
  try {
    const response = await fetch('./build-info.json');
    if (!response.ok) return;
    const info = await response.json();
    buildInfo.textContent = `Збірка: ${info.commit} · ${info.builtAt.slice(0, 10)}`;
  } catch {
    // Без збирання (запуск із src) файлу немає — це не помилка.
  }
}

searchInput.addEventListener('input', render);
sortSelect.addEventListener('change', render);
render();
showBuildInfo();
