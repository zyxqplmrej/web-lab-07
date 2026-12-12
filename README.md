# Каталог рецептів — CI/CD та DevOps

Лабораторна робота 7 з курсу «WEB-програмування», варіант 19: предметна область «Рецепти», додаткова функція — сортування за часом приготування.

Статичний вебзастосунок без сервера та бази даних: пошук рецептів за назвою і сортування за часом (спочатку швидкі / спочатку тривалі). Застосунок автоматично тестується, збирається та публікується через GitHub Actions, а також запускається у Docker-контейнері.

## Вимоги

- Node.js 22 або новіша версія та npm
- Git
- Docker Desktop або Docker Engine (для контейнера)

## Команди

```
npm ci                # встановлення за package-lock.json
npm test              # автоматизовані тести (node:test)
npm run build         # збирання артефакту dist/
npm run serve         # локальний перегляд dist/ на http://localhost:3000
npm run demo:catalog  # пошук і сортування в терміналі
npm run demo:dist     # перевірка артефакту dist/
npm run demo:smoke    # перевірка доступності сайту (npm run demo:smoke -- URL для іншої адреси)
```

## Структура

```
.github/workflows/ci-cd.yml   workflow GitHub Actions
src/                          вихідні файли сайту (index.html, app.js, catalog.js, style.css)
test/catalog.test.js          автоматизовані тести
build.mjs                     збирання: src/ -> dist/ + build-info.json
serve.mjs                     локальний статичний сервер для dist/
demo.mjs                      демонстраційні перевірки для звіту
Dockerfile, .dockerignore     контейнеризація (multi-stage: Node.js -> Nginx)
```

## CI/CD

Workflow `Catalog CI/CD` складається з двох jobs:

1. `build` запускається для push і pull request у `main`, а також вручну: `npm ci`, `npm test`, `npm run build`, збереження артефактів `catalog-dist` та `github-pages`.
2. `deploy` запускається лише для push у `main` після успішного `build` (`needs: build`) і публікує сайт на GitHub Pages. Дозволи `pages: write` та `id-token: write` надано лише цьому job.

Помилка в тестах зупиняє `build`, тому збирання й публікація не виконуються. Для публікації в Settings → Pages оберіть Source: GitHub Actions.

## Docker

```
docker build -t devops-catalog:1.0 .
docker run --rm -d --name catalog -p 127.0.0.1:8080:80 devops-catalog:1.0
docker ps
docker logs catalog
curl http://localhost:8080
docker stop catalog
```

Під час `docker build` на першому етапі виконуються тести й збирання, на другому Nginx віддає лише готові статичні файли.
