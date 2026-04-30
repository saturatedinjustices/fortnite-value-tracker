# ⚡ Fortnite Account Value Tracker

A public tool that lets users log in with their Epic Games account and see their full Fortnite locker with estimated V-Bucks and £/$ value.

---

## How it works

1. User clicks **"Login with Epic Games"**
2. Epic generates a device code — user visits Epic's login page and enters it
3. Your backend polls Epic for the access token
4. Once authenticated, it calls Epic's `QueryProfile` API to get the locker
5. Cosmetic info + rarity-based prices are fetched from `fortnite-api.com`
6. Full locker grid displayed with total value in V-Bucks, £ and $

No passwords ever touch your server. Uses Epic's official OAuth device flow.

---

## Local development

```bash
npm install
node server.js
# Open http://localhost:3000
```

---

## Deploy to Railway (free)

1. Push this folder to a GitHub repo
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Select your repo
4. Railway auto-detects Node.js and runs `npm start`
5. Click **Settings → Generate Domain** to get your public URL

That's it — no environment variables needed.

---

## File structure

```
fortnite-value-tracker/
├── server.js          ← Express backend (auth, locker, prices)
├── package.json
└── public/
    └── index.html     ← Fortnite-styled frontend
```

---

## V-Bucks conversion rate

| Rarity | V-Bucks |
|--------|---------|
| Common | 500 |
| Uncommon | 800 |
| Rare | 1,200 |
| Epic | 1,500 |
| Legendary | 2,000 |

£ value calculated at £0.08 per V-Buck (1,000 V-Bucks ≈ £7.99)
$ value calculated at $0.10 per V-Buck (1,000 V-Bucks ≈ $9.99)
