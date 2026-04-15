# Amazon Importer — Competitive Analysis & MVP Blueprint
### Target: Clone + Improve `Importio: EZ Amazon Importer`

---

## 1. COMPETITIVE ANALYSIS

### App Overview
| Field | Detail |
|-------|--------|
| Name | Importio: EZ Amazon Importer |
| Developer | Madgic (Hanoi, VN) |
| Launched | July 28, 2025 |
| Rating | 5.0 / 5 (4 reviews — very new) |
| Price | **Free** (no paid plans visible) |
| Category | Store Data Importer |

### Core Features (Reverse Engineered)
1. **Single Import** — paste one Amazon URL → scrape → push to Shopify
2. **Bulk Import** — multiple URLs at once
3. **Seller Store Import** — import all products from an Amazon seller page
4. **Full Product Data** — titles, images, variants, prices, descriptions
5. **Auto-Sync** — scheduled updates from Amazon to keep data fresh
6. **Price Sync** — keeps Shopify price aligned with Amazon price
7. **Two-way Sync** — listed as a feature (likely price/inventory back)
8. **Affiliate Button Support** — "Buy on Amazon" CTA for affiliate monetization

### UX/UI Weaknesses (Opportunities for Us)
- Only 4 reviews = immature UX, likely rough edges
- No visible price markup/margin tools
- No import preview before pushing
- No bulk progress indicator
- No profit calculator
- No category/collection mapping
- No SEO rewrite of descriptions
- Free only = no monetization = risk of abandonment by developer

### Target Users
- Amazon sellers wanting a Shopify presence
- Amazon dropshippers (list on Shopify, fulfill from Amazon)
- Affiliate marketers (Amazon Associates)
- Catalog builders wanting quick product sourcing

### Strengths to Match
- Clean "paste URL → import" core flow
- Auto-sync keeps data fresh
- Free tier lowers barrier to install

### Improvements We'll Ship
| Feature | Their App | Our MVP |
|---------|-----------|---------|
| Import preview | ❌ | ✅ |
| Price markup rules | ❌ | ✅ |
| Collection mapping | ❌ | ✅ |
| Import progress bar | ❌ | ✅ |
| Profit calculator | ❌ | ✅ |
| Description rewrite | ❌ | ✅ (optional AI rewrite) |
| Affiliate link embed | ✅ | ✅ |
| Sync frequency control | Basic | Advanced (hourly/daily/weekly) |
| Import history log | Unknown | ✅ Full audit trail |

---

## 2. MVP DEFINITION

### Must-Have (Launch)
1. OAuth install flow (Shopify standard)
2. Dashboard with stats (total imported, synced, pending)
3. Single product import by Amazon URL
4. Bulk import (up to 20 URLs at once)
5. Product preview modal before pushing to Shopify
6. Price markup rule (fixed $ or % above Amazon price)
7. Import to specific Shopify collection
8. Import history with status (success/failed/synced)
9. Auto-sync toggle per product (daily)
10. Settings page (API key, default markup, default collection)
11. Webhooks: app/uninstalled (GDPR required)

### Nice-to-Have (v1.1)
- Seller store bulk import
- AI description rewrite
- Profit margin calculator
- Scheduled sync reports by email
- Multi-marketplace (amazon.fr, amazon.de, etc.)

### Out of Scope (MVP)
- Review import
- Amazon FBA inventory sync
- Full two-way sync
- Mobile app

---

## 3. TECHNICAL ARCHITECTURE

### Stack Decision
```
Frontend:  Remix (React) + Shopify Polaris
Backend:   Node.js (Remix loaders/actions)
Database:  PostgreSQL via Prisma (Railway)
Scraping:  ScraperAPI (structured endpoint) — you already have key
Queue:     BullMQ + Redis (async import jobs)
Auth:      Shopify OAuth via @shopify/shopify-app-remix
Hosting:   Railway (you already use it)
```

### Why Remix (Not Express)?
- Shopify CLI default template in 2025
- File-based routing matches Shopify Admin embed
- Server-side rendering = faster initial load
- Loaders/actions replace REST routes cleanly

### Folder Structure
```
amazon-importer/
├── prisma/
│   └── schema.prisma              # DB models
├── app/
│   ├── shopify.server.js          # Shopify app config
│   ├── db.server.js               # Prisma client
│   ├── routes/
│   │   ├── app.jsx                # Root layout (App Bridge)
│   │   ├── app._index.jsx         # Dashboard
│   │   ├── app.import.jsx         # Import page
│   │   ├── app.products.jsx       # Products list + sync
│   │   ├── app.settings.jsx       # Settings
│   │   ├── api.import.jsx         # Import API (called from UI)
│   │   ├── api.sync.jsx           # Manual sync trigger
│   │   └── webhooks.jsx           # Shopify webhooks
│   ├── services/
│   │   ├── amazon.server.js       # ScraperAPI wrapper
│   │   ├── shopify-product.server.js  # GraphQL product creator
│   │   └── sync.server.js         # Sync scheduler logic
│   └── utils/
│       └── pricing.js             # Markup calculation
├── public/
│   └── icon.png
├── package.json
├── shopify.app.toml
├── remix.config.js
└── .env
```

### Data Models (Prisma)
```prisma
model Session {
  id          String    @id
  shop        String
  state       String
  isOnline    Boolean   @default(false)
  scope       String?
  expires     DateTime?
  accessToken String
  userId      BigInt?
}

model ImportedProduct {
  id              String    @id @default(cuid())
  shop            String
  shopifyId       String    @unique  # Shopify product GID
  asin            String
  amazonUrl       String
  title           String
  price           Float
  shopifyPrice    Float
  lastSyncAt      DateTime?
  autoSync        Boolean   @default(false)
  syncFrequency   String    @default("daily")  # hourly/daily/weekly
  status          String    @default("active")  # active/paused/deleted
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}

model ImportJob {
  id          String    @id @default(cuid())
  shop        String
  urls        String[]
  status      String    @default("pending")  # pending/running/done/failed
  total       Int       @default(0)
  completed   Int       @default(0)
  failed      Int       @default(0)
  errors      Json?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}

model Settings {
  id              String  @id @default(cuid())
  shop            String  @unique
  scraperApiKey   String?
  defaultMarkup   Float   @default(0)    # percentage
  markupType      String  @default("percentage")  # percentage/fixed
  defaultCollId   String?
  affiliateTag    String?
  syncEnabled     Boolean @default(false)
}
```

### API Endpoints
| Route | Method | Description |
|-------|--------|-------------|
| `/api/import` | POST | Start an import job (1 or bulk) |
| `/api/import/:jobId` | GET | Poll job status |
| `/api/sync` | POST | Trigger manual sync for a product |
| `/api/preview` | POST | Preview Amazon data before import |
| `/webhooks` | POST | Handle Shopify webhooks |

### ScraperAPI Integration
```js
// Structured endpoint — returns clean JSON, no HTML parsing needed
const SCRAPER_URL = `https://api.scraperapi.com/structured/amazon/product`;

async function scrapeAmazon(url, apiKey) {
  const asin = extractASIN(url);
  const res = await fetch(`${SCRAPER_URL}?api_key=${apiKey}&asin=${asin}&country=us`);
  return res.json();
  // Returns: {name, price, images, description, variants, brand, rating, ...}
}
```

---

## 4. UI/UX DESIGN

### Pages & Components

#### 1. Dashboard (app._index)
```
┌─────────────────────────────────────────┐
│  📦 Amazon Importer                     │
├──────────┬──────────┬──────────┬────────┤
│ Imported │  Synced  │ Pending  │ Failed │
│    42    │   38     │    2     │   2    │
├─────────────────────────────────────────┤
│  [+ Import New Products]  [↻ Sync All]  │
├─────────────────────────────────────────┤
│  Recent Imports                         │
│  ─────────────────────────────────────  │
│  ✅ Blue Widget - $24.99 - 2h ago       │
│  ✅ Red Gadget  - $12.50 - 3h ago       │
│  ❌ [url] - Failed: blocked - 1d ago    │
└─────────────────────────────────────────┘
```

#### 2. Import Page (app.import)
```
┌─────────────────────────────────────────┐
│  Import Amazon Products                 │
│                                         │
│  ○ Single URL   ● Bulk URLs             │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ https://amazon.com/dp/...       │    │
│  │ https://amazon.com/dp/...       │    │
│  │ + Add another URL               │    │
│  └─────────────────────────────────┘    │
│                                         │
│  Price Markup: [20%] [Type: %]          │
│  Collection: [General ▾]                │
│  Affiliate Tag: [your-tag-20]           │
│                                         │
│  [Preview First] [→ Import Now]         │
│                                         │
│  ─────── Progress ──────────────────    │
│  ████████░░░░░ 3/5 importing...         │
└─────────────────────────────────────────┘
```

#### 3. Products List (app.products)
- DataTable with: thumbnail, title, ASIN, Amazon price, Shopify price, sync status, last synced
- Row actions: Sync Now, Edit Price, Remove
- Bulk actions: Sync Selected, Remove Selected

#### 4. Import Preview Modal
- Shows: title, images carousel, price, variants table
- Allows: edit title, edit price, select collection
- CTA: "Confirm Import" or "Cancel"

---

## 5. PRICING PLANS

### Recommended Structure
```
FREE PLAN
─────────
✓ 10 product imports/month
✓ Manual import only
✓ Basic product data (title, images, price)
✗ Auto-sync
✗ Bulk import
✗ Price markup rules
Price: $0/month

BASIC PLAN — $9.99/month
──────────────────────────
✓ 100 imports/month
✓ Bulk import (up to 10 URLs)
✓ Auto-sync (daily)
✓ Price markup rules
✓ Collection mapping
✗ Priority scraping
✗ Seller store import

PRO PLAN — $24.99/month
─────────────────────────
✓ Unlimited imports
✓ Bulk import (up to 50 URLs)
✓ Auto-sync (hourly/daily/weekly)
✓ Full price markup controls
✓ Seller store import
✓ Priority scraping (faster)
✓ Email sync reports
```

### Shopify Billing Implementation
```js
// In app.jsx loader or onboarding route:
const billing = await shopify.billing.check({
  session,
  plans: ['Basic', 'Pro'],
  isTest: process.env.NODE_ENV === 'development',
});

// Create subscription:
await shopify.billing.request({
  session,
  plan: 'Pro',
  isTest: false,
});

// In shopify.app.toml:
// [billing]
//   [[billing.subscription]]
//   name = "Basic"
//   price = 9.99
//   currency_code = "USD"
//   interval = "EVERY_30_DAYS"
```

---
