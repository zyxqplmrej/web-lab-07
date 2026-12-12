// Каталог рецептів (варіант 19): дані та чиста бізнес-логіка без доступу до DOM,
// тому її можна перевіряти автоматизованими тестами в Node.js.

export const recipes = [
  { title: 'Борщ український', category: 'Перші страви', minutes: 120 },
  { title: 'Вареники з картоплею', category: 'Другі страви', minutes: 75 },
  { title: 'Грецький салат', category: 'Салати', minutes: 15 },
  { title: 'Яблучний пиріг', category: 'Випічка', minutes: 60 },
  { title: 'Сирники', category: 'Десерти', minutes: 30 },
  { title: 'Млинці', category: 'Випічка', minutes: 30 },
  { title: 'Узвар', category: 'Напої', minutes: 45 },
  { title: 'Деруни', category: 'Другі страви', minutes: 40 }
];

// Пошук за назвою: регістр і пробіли по краях запиту ігноруються.
export function filterRecipes(items, query = '') {
  const q = query.trim().toLowerCase();
  return items.filter((item) => item.title.toLowerCase().includes(q));
}

const collator = new Intl.Collator('uk');

// Додаткова функція варіанта 19: сортування за часом приготування.
// direction: 'asc' — спочатку швидкі, 'desc' — спочатку тривалі.
// Вихідний масив не змінюється; за однакового часу порядок задає назва.
export function sortByTime(items, direction = 'asc') {
  if (direction !== 'asc' && direction !== 'desc') {
    throw new RangeError(`Unknown sort direction: ${direction}`);
  }
  const sign = direction === 'asc' ? 1 : -1;
  return [...items].sort(
    (a, b) => sign * (a.minutes - b.minutes) || collator.compare(a.title, b.title)
  );
}

// Пошук і сортування разом. order: 'none' | 'asc' | 'desc'.
export function applyView(items, query = '', order = 'none') {
  const found = filterRecipes(items, query);
  return order === 'none' ? found : sortByTime(found, order);
}

// 90 -> «1 год 30 хв», 45 -> «45 хв», 120 -> «2 год».
export function formatMinutes(minutes) {
  if (!Number.isInteger(minutes) || minutes < 0) {
    throw new RangeError(`Invalid minutes: ${minutes}`);
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} хв`;
  return rest === 0 ? `${hours} год` : `${hours} год ${rest} хв`;
}
