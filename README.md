# Translation Engine
### India's DeepTech Commercialization Platform

Connect deeptech entrepreneurs with labs, corporate pilots, unsolved problems, and subject matter experts — organized by city.

**Launch cities:** Ahmedabad · Bangalore · Delhi · Pune

---

## Quick Start

```bash
# Backend (Python + FastAPI)
cd backend
cp .env.example .env    # Add DATABASE_URL, SECRET_KEY, and optional OPENAI_API_KEY
pip install -r requirements.txt
python seed.py          # Seed database with city-specific data
uvicorn main:app --reload

# Frontend (React + Vite)
cd frontend
npm install
echo "VITE_API_URL=/api" > .env.local
npm run dev
```

App: http://localhost:5173  
API Docs: http://localhost:8000/docs

**Test logins (after seeding):**
- Founder: `ravi.kumar@photocatalyst.io` / `Founder@1234`
- Org Admin: `admin@ciie.co` / `OrgAdmin@1234`
- Platform Admin: `admin@translationengine.in` / `Admin@1234`

---

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full instructions.

**Recommended stack:**
- Frontend → Vercel (free)
- Backend + DB → Railway (~$10/month)

---

## Features

- 🔬 **Resource Library** — Labs, infrastructure, and equipment bookable by city
- 🤝 **Corporate Pilots** — Verified companies offering paid pilot programs
- 💡 **Problem Statements** — Open challenges with grant funding
- 🧠 **Expert Network** — Researchers, industry veterans, advisors
- 📅 **Booking System** — Request, track, and manage all bookings
- 💬 **Messaging** — Direct messaging between all stakeholders
- 👥 **Network** — Connect with founders, orgs, and experts in your city
- 📍 **City Switching** — Instant switch between Ahmedabad, Bangalore, Delhi, Pune
- 🎙 **Meeting Workspace** — Granola-style call transcription & AI summaries
  - Record directly in the browser (phone or laptop mic)
  - Upload audio files (MP3, WAV, M4A, WEBM up to 200MB)
  - Live on-device transcription via Web Speech API
  - Whisper-powered accurate transcription with timestamps
  - GPT-4 powered summaries with action items, decisions, key topics, sentiment
  - One-click sharing of summaries with Translation Endeavors teammates
  - Team inbox for "Shared With Me" meeting notes
  - Interactive action item checklists

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, React Router v6 |
| Backend | Python 3.11, FastAPI, SQLAlchemy |
| Database | PostgreSQL |
| Auth | JWT (python-jose), bcrypt |
| Deployment | Vercel + Railway |
