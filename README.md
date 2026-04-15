# AmaZonia: Amazon Importer
### Production-ready Shopify App MVP — Clone + Improvement of Importio

---

## 📁 Project Structure

```
amazon-importer/
├── app/
│   ├── entry.client.jsx          # Remix client hydration
│   ├── entry.server.jsx          # Remix server + sync scheduler
│   ├── root.jsx                  # HTML document root
│   ├── shopify.server.js         # Shopify app config + OAuth
│   ├── db.server.js              # Prisma client singleton
│   ├── routes/
│   │   ├── app.jsx               # Root layout (App Bridge + Polaris)
│   │   ├── app._index.jsx        # Dashboard
│   │   ├── app.import.jsx        # Import page (single + bulk)
│   │   ├── app.products.jsx      # Products management
│   │   ├── app.settings.jsx      # Settings
│   │   ├── api.import.jsx        # POST import + GET job status (base)
│   │   ├── api.import.$jobId.jsx # GET /api/import/:jobId (polling)
│   │   ├── api.preview.jsx       # POST preview (before import)
│   │   ├── api.sync.jsx          # POST manual sync
│   │   ├── api.test-scraper.jsx  # POST test API key
│   │   ├── auth.$.jsx            # OAuth catch-all
│   │   ├── webhooks.jsx          # Shopify webhooks
│   │   └── health.jsx            # Health check
│   └── services/
│       ├── amazon.server.js      # ScraperAPI wrapper + ASIN extraction
│       ├── shopify-product.server.js  # Shopify GraphQL product CRUD
│       └── sync.server.js        # Background cron sync scheduler
├── prisma/
│   ├── schema.prisma             # DB models
│   └── migrations/
│       └── 0001_init.sql         # Initial migration
├── .env.example                  # Environment template
├── package.json
├── shopify.app.toml              # Shopify app config + billing plans
├── railway.toml                  # Railway deployment config
├── vite.config.js
├── ANALYSIS.md                   # Full competitive analysis + architecture
└── SUBMISSION_KIT.md             # App Store listing + submission guide
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js 20+
- PostgreSQL (or use Railway's PostgreSQL addon)
- Shopify Partner account
- Shopify development store
- ScraperAPI account (free tier: 5,000 credits/month)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```

Edit `.env` with your values:
```
SHOPIFY_API_KEY=       # From Partner Dashboard
SHOPIFY_API_SECRET=    # From Partner Dashboard
SHOPIFY_APP_URL=       # Will be set by `shopify app dev` tunnel
DATABASE_URL=          # PostgreSQL URL
SCRAPERAPI_KEY=        # From scraperapi.com
SHOPIFY_SHOP=          # your-store.myshopify.com
```

### 3. Set up database
```bash
npx prisma generate
npx prisma migrate dev --name init
```

### 4. Start development server
```bash
shopify app dev
```

The Shopify CLI will:
- Create a secure tunnel to your localhost
- Set `SHOPIFY_APP_URL` automatically
- Open the install URL in your browser
- Hot-reload on file changes

---

## 🚀 Deploy to Railway

### One-time setup

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Create project
railway init

# Add PostgreSQL plugin
railway add postgresql

# Set environment variables
railway variables set SHOPIFY_API_KEY="your_key"
railway variables set SHOPIFY_API_SECRET="your_secret"
railway variables set SHOPIFY_APP_URL="https://your-project.railway.app"
railway variables set SCOPES="read_products,write_products,read_publications,write_publications"
railway variables set SCRAPERAPI_KEY="your_scraperapi_key"
# DATABASE_URL is auto-set by Railway's PostgreSQL plugin

# Deploy
railway up
```

### Update app URL in Shopify
After Railway gives you a URL:
1. Partner Dashboard → Your App → App Setup
2. Update **App URL** and **Redirect URLs**
3. Redeploy: `railway up`

---

## 🔑 ScraperAPI Setup

1. Sign up at https://www.scraperapi.com/ (free: 5,000 credits/month)
2. Copy your API key from the dashboard
3. Add to `.env` as `SCRAPERAPI_KEY`
4. Or enter it in the app's Settings page after installing

**Credit usage:**
- 1 product import = ~5 credits (Amazon structured endpoint)
- Free tier: ~1,000 imports/month
- $49/month plan: ~20,000 imports/month

---

## 📱 Pages Overview

| Route | Purpose |
|-------|---------|
| `/app` | Dashboard — stats + recent imports |
| `/app/import` | Import page — single/bulk URL import |
| `/app/products` | Products table — manage, sync, delete |
| `/app/settings` | API key, markup defaults, sync config |

---

## 🔄 Import Flow

```
User pastes URL
     ↓
POST /api/import  { urls: [...], markup: 20, ... }
     ↓
Job created in DB (status: "running")
     ↓
Background: scrapeProduct() → ScraperAPI structured endpoint
     ↓
Background: createShopifyProduct() → Shopify GraphQL Admin API
     ↓
Background: Save to ImportedProduct table
     ↓
UI polls GET /api/import/:jobId every 2s
     ↓
Job marked "done" → UI shows success banner
```

---

## ⚠️ Known Limitations (v1.0)

1. **Sync requires UI trigger** — background cron updates DB records but doesn't push price changes to Shopify (needs per-shop access token retrieval from sessions table)
2. **No seller store import** — bulk by seller URL not in v1.0
3. **ScraperAPI credits** — merchants need their own ScraperAPI key
4. **Railway free tier** — has cold starts; upgrade to paid for production

---

## 🔧 Fixes for Known Limitations

### Fix auto-sync pushing to Shopify:
In `sync.server.js`, after getting `amazonData`, add:
```js
// Get session for this shop
const sessions = await prisma.session.findMany({ where: { shop } });
const session = sessions[0];
if (session) {
  const { admin } = await shopify.authenticate.admin(/* reconstruct request */);
  await updateShopifyProduct(admin.graphql, product.shopifyId, amazonData, settings);
}
```
Note: Background jobs can't use Remix's `authenticate.admin()` directly. Solution: store access tokens separately and use `@shopify/shopify-api` directly.

---

## 📄 License
MIT — Use freely for your Shopify app submission.
