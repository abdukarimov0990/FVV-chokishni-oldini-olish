# Backend

Run:

```bash
npm start
```

Server:

- `http://localhost:5500`

## Telegram bot

`backend/.env.example` asosida `backend/.env` yarating va yangi tokenni yozing:

```env
TELEGRAM_BOT_TOKEN=YANGI_BOT_TOKEN
```

Ota-ona botga `/start` bosib, telefon raqamini yuboradi. Raqam tizimdagi
o‘quvchi ota-onasi raqami bilan mos kelsa, inspektor `Qayd qilish` tugmasini
bosganda Telegram orqali xabar yuboriladi.

Main endpoints:

- `GET /api/health`
- `GET /api/districts`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/goals/current`
- `POST /api/goals`
- `GET /api/checks?date=YYYY-MM-DD`
- `POST /api/checks`
- `GET /api/admin/summary?date=YYYY-MM-DD`
- `GET /api/admin/trend?endDate=YYYY-MM-DD&days=7`
- `GET /api/admin/workers?date=YYYY-MM-DD`
- `GET /api/admin/compare?date1=YYYY-MM-DD&date2=YYYY-MM-DD`

Default accounts:

-- `admin / 111223` for every admin panel
-- `ishchi1..8 / 122333` for inspektor accounts in each district
