# ShutterStack

A Progressive Web Application for photography booking. Clients browse packages and book photographers; photographers manage packages, availability, and bookings.


## Stack

- **Frontend:** React 18, Vite, React Router, Zustand, Axios, Tailwind CSS, Service Worker, IndexedDB, Web Push
- **Backend:** Node.js, Express, MongoDB (Mongoose), JWT, bcryptjs, web-push
- **Testing:** Jest, supertest, Postman

## Project Structure

```
shutterstack/
├── frontend/      # React + Vite PWA
├── backend/       # Express + Mongoose API
├── .gitignore
└── README.md
```

## Setup

### Backend

```bash
cd backend
npm install
npm run dev                # starts on :5000
```

### Frontend

```bash
cd frontend
npm install
npm run dev                # starts on :5173
```

## Available scripts

### Backend
- `npm run dev` — nodemon hot-reload
- `npm start` — production
- `npm test` — Jest unit tests

### Frontend
- `npm run dev` — Vite dev server
- `npm run build` — production build
- `npm run preview` — preview production build

## API

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register user |
| POST | `/auth/login` | Login |
| GET/POST/PUT/DELETE | `/bookings[/:id]` | Booking CRUD |
| POST | `/bookings/:id/approve` | Photographer approve |
| POST | `/bookings/:id/reject` | Photographer reject |
| GET/POST/PUT/DELETE | `/packages[/:id]` | Package CRUD |
| GET/POST/DELETE | `/availability[/:id]` | Availability |
| POST | `/notifications/subscribe` | Subscribe push |

See `backend/postman-collection.json` for full examples.

## Features

**Client**
- Browse packages with real-time availability
- Book sessions (CRUD: create / reschedule / cancel)
- View bookings (online + offline via IndexedDB)
- Receive push notifications

**Photographer**
- Dashboard with metrics
- Package CRUD
- Availability management
- Approve / reject bookings
- Receive push notifications

## PWA

- `public/manifest.json` — installable app manifest
- `public/sw.js` — service worker with cache-first strategy and push handler
- Offline mode for previously fetched packages and bookings via IndexedDB
