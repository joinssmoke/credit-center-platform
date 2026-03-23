# 🏦 Центр Кредитования — Платформа

Веб-платформа для кредитного центра: обработка заявок клиентов, чат между клиентом и менеджером в реальном времени, управление документами и кредитными предложениями.

## Возможности

- **Клиент:** подача заявки по телефону, чат с менеджером, загрузка документов, просмотр кредитного предложения
- **Менеджер:** список клиентов, переписка, формирование предложений, управление документами
- **Администратор:** панель управления пользователями и менеджерами
- **Чат в реальном времени** через WebSocket
- **Загрузка файлов** (multer)
- **Ролевая модель:** client / manager / admin

## Технологический стек

| Слой | Технологии |
|------|-----------|
| Frontend | React 18, TypeScript, Vite, React Router 6 |
| Backend | Node.js, Express, WebSocket (ws) |
| ORM / БД | Prisma, SQLite (better-sqlite3) |
| Аутентификация | UUID-токены, сессии в БД |

## Структура проекта

```
├── backend/
│   ├── prisma/           # Схема БД и миграции
│   ├── routes/           # API-маршруты (auth, messages, files, admin, offer, documents)
│   ├── ws/               # WebSocket обработчик чата
│   ├── uploads/          # Загруженные файлы
│   ├── data/             # Seed-данные (JSON)
│   ├── server.js         # Точка входа
│   └── seed.js           # Наполнение БД
├── frontend/
│   └── src/
│       ├── components/   # Navbar
│       ├── contexts/     # AuthContext, WsContext
│       ├── pages/        # LoginPage, ClientDashboard, ChatPage, DocsPage,
│       │                 # OfferPage, ManagerDashboard, ManagerClientView, AdminDashboard
│       ├── App.tsx        # Маршрутизация
│       └── types.ts       # TypeScript-типы
└── README.md
```

## Быстрый старт

### Требования

- **Node.js** ≥ 18
- **npm** ≥ 9

### 1. Клонирование

```bash
git clone git@github.com:joinssmoke/credit-center-platform.git
cd credit-center-platform
```

### 2. Backend

```bash
cd backend
npm install

# Создать файл .env
echo DATABASE_URL=file:./prisma/dev.db > .env

# Миграции и seed
npx prisma migrate dev --name init
node seed.js

# Запуск
npm run dev
```

Backend запустится на `http://localhost:3001`.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend откроется на `http://localhost:5173`.

## API-маршруты

| Метод | Путь | Описание |
|-------|------|----------|
| POST | `/api/auth/client` | Вход клиента (телефон + имя) |
| POST | `/api/auth/manager` | Вход менеджера (логин + пароль) |
| GET | `/api/auth/me` | Текущий пользователь |
| GET/POST | `/api/messages/*` | Сообщения чата |
| POST | `/api/files/upload` | Загрузка файлов |
| GET/POST | `/api/offer/*` | Кредитные предложения |
| GET/POST | `/api/documents/*` | Документы клиентов |
| GET/POST | `/api/admin/*` | Администрирование |
| GET | `/api/health` | Проверка состояния сервера |

## Лицензия

MIT
