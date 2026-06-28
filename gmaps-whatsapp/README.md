# LeadFlow — Google Maps Scraper + WhatsApp Bulk Sender

## Tech Stack
- **Backend**: Node.js + Express + Playwright + Socket.IO
- **Frontend**: React + Vite (dark UI)
- **DB**: Supabase (PostgreSQL via Prisma)
- **WhatsApp**: Evolution API
- **Hosting**: Render (free tier)

## Features
- Google Maps scrape — Puri city ya specific area
- Category expansion (gym → fitness center, yoga studio, etc.)
- Live progress via Socket.IO
- Leads table with filters, select, search
- Phone number extraction
- Bulk WhatsApp sending with custom template + variables ({{name}}, {{category}}, {{city}})
- Daily limit control (aaj 100 bhejne hain → 100 set karo)
- CSV export
- Evolution API connection test

---

## Local Setup

```bash
# 1. Backend
cd backend
npm install
npx playwright install chromium --with-deps
cp .env.example .env
# .env mein DATABASE_URL dalo (Supabase connection string)

npx prisma db push
node server.js

# 2. Frontend (alag terminal)
cd frontend
npm install
# .env.local banao:
echo "VITE_BACKEND_URL=http://localhost:3001" > .env.local
npm run dev
```

---

## Render Deployment

### Backend (Web Service)
- **Build**: `cd backend && npm install && npx playwright install chromium --with-deps && npx prisma generate && npx prisma db push`
- **Start**: `cd backend && node server.js`
- **Env Vars**:
  - `DATABASE_URL` = Supabase connection string (Transaction mode, port 6543)
  - `NODE_ENV` = production
  - `PLAYWRIGHT_BROWSERS_PATH` = /opt/render/.cache/ms-playwright

### Frontend (Static Site)
- **Build**: `cd frontend && npm install && npm run build`
- **Publish**: `./frontend/dist`
- **Env Vars**:
  - `VITE_BACKEND_URL` = https://your-backend.onrender.com

---

## Supabase DATABASE_URL Format
```
postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1
```

---

## Evolution API Setup
1. Evolution API panel: https://evolution-api-y7mo.onrender.com
2. Instance banao → QR scan karo WhatsApp se
3. Instance naam + API Key → LeadFlow Settings tab mein dalo
4. Test Connection click karo

---

## Message Template Variables
- `{{name}}` — Business name
- `{{category}}` — Business category  
- `{{city}}` — City

---

## Important Notes
- Render free tier pe cold start hota hai (50s delay first request)
- Phone number extraction slow hai — Playwright har lead ka page open karta hai
- WhatsApp ban se bachne ke liye minimum 3s delay rakho
- Supabase `prisma migrate dev` kaam nahi karta — always use `npx prisma db push`
