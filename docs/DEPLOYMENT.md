# Translation Engine — Deployment Guide
## Full-Stack Deployment: Vercel (Frontend) + Railway (Backend + PostgreSQL)

---

## Architecture Overview

```
[Browser] → Vercel (React/Vite) → Railway FastAPI → Railway PostgreSQL
```

- **Frontend:** React + Vite → deployed on Vercel (free tier)
- **Backend:** Python FastAPI → deployed on Railway ($5/mo)
- **Database:** PostgreSQL → Railway addon ($5/mo)
- **Total estimated cost:** ~$10/month

---

## Step 1: Prepare Your Code Repository

```bash
# Create a GitHub repo and push the project
git init
git add .
git commit -m "Initial commit: Translation Engine"
git remote add origin https://github.com/YOUR_USERNAME/translation-engine.git
git push -u origin main
```

---

## Step 2: Deploy the Backend on Railway

### 2a. Create Railway Account
1. Go to https://railway.app and sign up
2. Connect your GitHub account

### 2b. Create a new project
1. Click **"New Project"**
2. Select **"Deploy from GitHub repo"**
3. Choose the `translation-engine` repo
4. Set **Root Directory** to `backend`

### 2c. Add PostgreSQL Database
1. In your Railway project, click **"New Service"**
2. Select **"Database" → "Add PostgreSQL"**
3. Wait for it to provision (~1 minute)
4. Click the PostgreSQL service → **"Variables"** tab
5. Copy the `DATABASE_URL` value (it starts with `postgresql://`)

### 2d. Configure Backend Environment Variables
In Railway, go to your FastAPI service → **"Variables"** tab and add:

```
DATABASE_URL=<paste the PostgreSQL DATABASE_URL from above>
SECRET_KEY=<generate a secure random string, e.g. run: openssl rand -hex 32>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=10080
FRONTEND_URL=https://your-app.vercel.app
```

> ⚠️ SECRET_KEY must be at least 32 random characters. Never commit this to git.

### 2e. Add Railway build files

Create `/backend/Procfile`:
```
web: uvicorn main:app --host 0.0.0.0 --port $PORT
```

Create `/backend/railway.json`:
```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "NIXPACKS"
  },
  "deploy": {
    "startCommand": "uvicorn main:app --host 0.0.0.0 --port $PORT",
    "healthcheckPath": "/health",
    "restartPolicyType": "ON_FAILURE"
  }
}
```

### 2f. Deploy and seed
1. Push to GitHub — Railway auto-deploys
2. Once live, open a Railway shell or run locally:
```bash
cd backend
# Copy .env.example to .env and fill in DATABASE_URL + SECRET_KEY
cp .env.example .env
pip install -r requirements.txt
python seed.py
```

3. Your API will be live at: `https://your-service.up.railway.app`
4. Test it: `https://your-service.up.railway.app/docs` (Swagger UI)

---

## Step 3: Deploy the Frontend on Vercel

### 3a. Create Vercel Account
1. Go to https://vercel.com and sign up with GitHub

### 3b. Import the project
1. Click **"Add New Project"**
2. Import your `translation-engine` repo
3. Set **Root Directory** to `frontend`
4. Framework Preset: **Vite**

### 3c. Set environment variables in Vercel
In the project settings → "Environment Variables":

```
VITE_API_URL=https://your-backend.up.railway.app/api
```

> Replace with your actual Railway backend URL from Step 2.

### 3d. Deploy
1. Click **Deploy** — Vercel builds and deploys automatically
2. Your app will be live at: `https://translation-engine.vercel.app` (or your custom domain)

### 3e. Update CORS on backend
Go back to Railway → update `FRONTEND_URL` to your Vercel URL:
```
FRONTEND_URL=https://translation-engine.vercel.app
```

---

## Step 4: Test the Deployment

Open your Vercel URL and test these flows:

### As a Founder:
- Login: `ravi.kumar@photocatalyst.io` / `Founder@1234`
- Browse resources in Ahmedabad
- Switch city using the city selector (top-right)
- Book a lab or expert session
- Check bookings page

### As an Org Admin:
- Login: `admin@ciie.co` / `OrgAdmin@1234`
- View incoming bookings
- Approve/reject booking requests

### As Platform Admin:
- Login: `admin@translationengine.in` / `Admin@1234`
- View `/docs` for all available API endpoints

---

## Step 5: Custom Domain (Optional)

### Vercel (Frontend)
1. Go to Project → Settings → Domains
2. Add `translationengine.in` (or any domain)
3. Follow DNS instructions

### Railway (Backend)
1. Go to Service → Settings → Domains
2. Add `api.translationengine.in`
3. Update `VITE_API_URL` on Vercel to match

---

## Step 6: Running Locally (Development)

```bash
# Terminal 1: Backend
cd backend
cp .env.example .env         # Fill in DATABASE_URL for a local Postgres
pip install -r requirements.txt
python seed.py               # Seed the database once
uvicorn main:app --reload    # Starts at http://localhost:8000

# Terminal 2: Frontend
cd frontend
npm install
# Create .env.local:
echo "VITE_API_URL=/api" > .env.local
npm run dev                  # Starts at http://localhost:5173
```

The Vite proxy in `vite.config.js` forwards `/api` → `http://localhost:8000` automatically.

---

## File Structure Reference

```
translation-engine/
├── backend/
│   ├── main.py              # FastAPI app entry + CORS
│   ├── config.py            # Settings (reads .env)
│   ├── models.py            # SQLAlchemy ORM models
│   ├── schemas.py           # Pydantic request/response schemas
│   ├── auth.py              # JWT auth utilities
│   ├── database.py          # DB connection + session
│   ├── seed.py              # City-specific seed data (run once)
│   ├── requirements.txt
│   ├── Procfile             # Railway start command
│   ├── railway.json         # Railway config
│   └── routers/
│       ├── auth.py          # /api/auth/* — register, login, me
│       ├── resources.py     # /api/resources/* — CRUD + city filter
│       ├── bookings.py      # /api/bookings/* — create, cancel, manage
│       └── comms.py         # /api/messages/*, /api/network/*, /api/organizations/*, /api/admin/*
│
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── package.json
    └── src/
        ├── main.jsx         # App entry
        ├── App.jsx          # Router + shell
        ├── index.css        # Global styles
        ├── lib/
        │   └── api.js       # Axios client + all API calls
        ├── hooks/
        │   └── useAuth.jsx  # Auth context + hooks
        ├── components/
        │   └── shared.jsx   # Avatar, TypeBadge, CitySelector, Modal, etc.
        └── pages/
            ├── Login.jsx
            ├── Register.jsx
            ├── Dashboard.jsx
            ├── Resources.jsx   # City-filtered resource library + booking modal
            ├── Network.jsx     # City-filtered people + connect/message
            ├── Messages.jsx    # Real-time threaded messaging
            ├── Bookings.jsx    # Booking management
            └── Profile.jsx     # Edit profile + city
```

---

## Adding More Cities

To add a new city (e.g., Mumbai):

1. **Backend** — `routers/auth.py`: add `"Mumbai"` to the allowed list in `change_city`
2. **Backend** — `routers/resources.py`: add to `SUPPORTED_CITIES`
3. **Frontend** — `components/shared.jsx`: add to `CITIES` array
4. **Frontend** — `pages/Register.jsx`: add to `CITIES` array
5. **Seed** — `seed.py`: add orgs and resources for Mumbai
6. **Run** `python seed.py` again (it checks for duplicates)

---

## API Documentation

After deployment, full interactive API docs are at:
- Swagger UI: `https://your-backend.up.railway.app/docs`
- ReDoc: `https://your-backend.up.railway.app/redoc`

Key endpoints:
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login (returns JWT) |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/auth/me/change-city` | Switch city |
| GET | `/api/resources?city=Ahmedabad` | List resources by city |
| POST | `/api/bookings` | Create booking |
| GET | `/api/bookings/my` | My bookings |
| GET | `/api/network/people?city=Bangalore` | People in city |
| POST | `/api/messages` | Send message |
| GET | `/api/messages/conversations` | All conversations |
| GET | `/api/messages/thread/{partnerId}` | Message thread |

---

## Security Checklist for Production

- [ ] Change `SECRET_KEY` to a strong random value
- [ ] Set `DEBUG=False` in production
- [ ] Enable HTTPS (automatic on Vercel + Railway)
- [ ] Review CORS origins (currently allows localhost + Vercel URL)
- [ ] Change all default seed passwords
- [ ] Set up database backups on Railway
- [ ] Consider rate limiting (add `slowapi` to requirements.txt)
