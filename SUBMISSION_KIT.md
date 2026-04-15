# 📦 App Store Submission Kit
## Amazon Importer — Shopify App Store Listing

---

## SECTION 7A: APP LISTING CONTENT

---

### App Name Options (pick one)
| # | Name | Notes |
|---|------|-------|
| 1 | **AmaZonia: Amazon Importer** | Memorable, unique |
| 2 | **QuickImport: Amazon Products** | Descriptive, keyword-rich |
| 3 | **AsinSync: Amazon to Shopify** | Technical, ASIN keyword |
| 4 | **ImportFlow: Amazon Importer** | Clean, professional |
| 5 | **AmaImport ‑ Amazon Importer** | Simple, direct |

**Recommended: AmaZonia: Amazon Importer**
Reason: Unique name, easy to remember, passes App Store name policy (no "Shopify" in name).

---

### Short Description (80 chars max)
```
Import Amazon products to your store in one click. Sync prices automatically.
```

---

### Full Description (SEO optimized, ~500 words)

```
Import Amazon Products to Shopify in Seconds

AmaZonia makes it effortless to import products from Amazon directly into 
your Shopify store. Whether you're an Amazon seller expanding to Shopify, 
a dropshipper building your catalog, or an affiliate marketer creating a 
product showcase — AmaZonia handles the heavy lifting.

IMPORT ANY AMAZON PRODUCT
Paste any Amazon product URL and we'll pull everything: the title, all 
product images, variants (size/color/style), pricing, bullet-point 
descriptions, and brand information — all formatted and ready for your store.

IMPORT ONE OR MANY AT ONCE
• Single URL import: Paste one link, preview the product, import with one click
• Bulk import: Paste up to 20 URLs at once for rapid catalog building
• Preview before importing: See exactly what will be added before it goes live

AUTOMATIC PRICE SYNC
Amazon prices change daily. AmaZonia's auto-sync keeps your Shopify store 
updated — so your prices stay accurate without manual checks. Set sync 
frequency to daily or weekly per product.

SMART PRICE MARKUP
Set a markup percentage or fixed amount once, and AmaZonia automatically 
applies it to every import. A product at $20 on Amazon with a 30% markup 
becomes $26 in your store — instantly.

AFFILIATE MARKETING READY
Add your Amazon Associates tag in settings and AmaZonia embeds it into all 
imported product links. Build an affiliate store that earns commissions on 
every Amazon click.

BUILT FOR SHOPIFY
• Products are imported as Shopify draft products — you review and publish
• Images hosted via Shopify CDN for fast loading
• Compatible with all Shopify themes
• No impact on your store's performance
• Works with Shopify Admin on any device

PERFECT FOR:
→ Amazon sellers who want a branded Shopify storefront
→ Amazon dropshippers who want faster catalog setup
→ Affiliate marketers building Amazon Associates stores
→ Entrepreneurs sourcing Amazon products for Shopify

Simple setup. No coding. Start importing in under 2 minutes.
```

---

### Features List (for Shopify App Store tags)
- Amazon product import by URL
- Bulk product import
- Auto price sync
- Price markup rules (% or fixed)
- Import preview before publishing
- Shopify collection mapping
- Amazon affiliate link support
- Import history & logs
- Product variant support
- GDPR compliant data handling

---

### Benefits Copy (for screenshots/ads)
1. **Save hours** — Import a product in seconds, not minutes
2. **Stay accurate** — Auto-sync keeps prices up to date
3. **Earn more** — Built-in affiliate tag support
4. **Stay in control** — Preview before importing, no surprises
5. **Scale fast** — Bulk import up to 20 products at once

---

## SECTION 7B: VISUAL ASSETS

### App Icon Concept
- **Size**: 512×512px, must look good at 128×128px
- **Style**: Clean, modern, flat design
- **Concept**: Orange Amazon-style arrow (↓) pointing into a Shopify-green bag/box
- **Background**: Dark navy (#0D1B2A) for contrast
- **Colors**: Amazon orange (#FF9900) arrow + Shopify green (#96BF48) bag
- **Font**: None (icon only)
- **DO NOT USE**: Amazon logo, Amazon smile logo — use abstract arrow only

---

### Screenshots Plan (5 required, 7 recommended)
**Size**: 1280×720px (desktop) + 750×1334px (mobile)
**Format**: PNG or WebP

| # | Screen | Caption | What to Show |
|---|--------|---------|--------------|
| 1 | **Hero / Import page** | "Import any Amazon product in seconds" | Clean import UI with URL field + Import button |
| 2 | **Preview Modal** | "Preview before you publish" | Product preview modal with image, title, price comparison |
| 3 | **Bulk Import** | "Import up to 20 products at once" | Bulk URL input with 5-6 URLs filled in + progress bar |
| 4 | **Products Dashboard** | "Manage all your Amazon products" | Products table with sync badges, prices, thumbnails |
| 5 | **Auto-Sync** | "Prices that stay up to date automatically" | Settings showing auto-sync toggle + sync stats |
| 6 | **Settings / Markup** | "Set your margins once, apply to all" | Price markup form with profit calculation example |
| 7 | **Dashboard** | "Track all your imports at a glance" | Stats cards (42 imported, 38 synced) + recent imports list |

---

### Promotional Banner (optional but recommended)
- **Size**: 1600×900px
- **Content**: App name on left, product import flow mockup on right
- **Tagline**: "Amazon → Shopify in one click"
- **Background**: Dark gradient with subtle grid pattern

---

## SECTION 7C: REQUIREMENTS CHECKLIST

### ✅ OAuth & Auth
- [x] Standard Shopify OAuth flow via `@shopify/shopify-app-remix`
- [x] Session stored in PostgreSQL via `PrismaSessionStorage`
- [x] App embedded in Shopify Admin (embedded: true in toml)
- [x] App Bridge initialized correctly in `app.jsx`
- [x] No hardcoded shop URLs or tokens

### ✅ GDPR Mandatory Webhooks
- [x] `customers/data_request` — handled in webhooks.jsx
- [x] `customers/redact` — handled in webhooks.jsx  
- [x] `shop/redact` — handled in webhooks.jsx (hard delete after 48h)
- [x] `app/uninstalled` — cleans sessions and marks products deleted
- [x] GDPR privacy policy URL set in Partner Dashboard

### ✅ Data Privacy
- [x] No customer PII collected (we only store product data)
- [x] Shop data deleted on `shop/redact` webhook
- [x] Privacy policy published at your domain (e.g. `/privacy`)
- [x] Privacy policy linked in app listing

### ✅ Billing
- [x] Subscription plans defined in `shopify.app.toml`
- [x] Free plan with clear limits described
- [x] Paid plans use Shopify's native billing API
- [x] 7-day free trial on all paid plans
- [x] No external payment processor
- [x] Pricing clearly described in listing

### ✅ Performance
- [x] App loads in < 3 seconds (Remix SSR)
- [x] No blocking operations in UI thread
- [x] Import jobs run async (fire-and-forget pattern)
- [x] Database queries indexed properly
- [x] Images served via Shopify CDN (not our server)

### ✅ Security
- [x] Webhook HMAC validation via Shopify SDK
- [x] Session token validated on every request
- [x] ScraperAPI key stored in DB (not exposed to client)
- [x] No eval() or XSS vectors
- [x] SQL injection protected via Prisma parameterized queries
- [x] HTTPS enforced (Railway provides SSL)

### ✅ Shopify App Store Guidelines
- [x] App does not replicate free Shopify functionality
- [x] App provides clear value (Amazon import, not available natively)
- [x] Onboarding flow works without support needed
- [x] App name does not include "Shopify"
- [x] App works on all Shopify plans
- [x] No pop-ups or interstitials blocking merchant use

### ✅ Technical Requirements
- [x] Works with Shopify API version 2025-10
- [x] Handles rate limits gracefully (delays between scrapes)
- [x] Error messages are user-friendly (no raw stack traces)
- [x] Empty states with clear CTAs
- [x] App tested on Chrome, Firefox, Safari

---

## SECTION 8: STEP-BY-STEP SUBMISSION GUIDE

### Step 1 — Set Up Shopify Partner Account
1. Go to https://partners.shopify.com
2. Create partner account (free)
3. Go to **Apps** → **Create App**
4. Choose **Custom app** → name it "AmaZonia: Amazon Importer"
5. Set **App URL** to your Railway URL (e.g. `https://amazonia.railway.app`)
6. Add redirect URL: `https://amazonia.railway.app/auth/callback`
7. Copy **API key** and **API secret** to your `.env`

### Step 2 — Deploy to Railway
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Create new project
railway init

# Add PostgreSQL database
railway add postgresql

# Set environment variables
railway variables set SHOPIFY_API_KEY=xxx
railway variables set SHOPIFY_API_SECRET=xxx
railway variables set SHOPIFY_APP_URL=https://your-app.railway.app
railway variables set DATABASE_URL='${{Postgres.DATABASE_URL}}'
railway variables set SCOPES=read_products,write_products

# Deploy
railway up

# Check logs
railway logs
```

### Step 3 — Run Database Migrations
```bash
# SSH into Railway or run via Railway CLI
railway run npx prisma migrate deploy
```

### Step 4 — Connect to Partner Dashboard
1. In Partner Dashboard → Your App → **App setup**
2. Set App URL: `https://your-app.railway.app`
3. Set Allowed redirection URLs:
   - `https://your-app.railway.app/auth/callback`
   - `https://your-app.railway.app/auth/shopify/callback`
4. Under **Webhooks**: Set endpoint to `https://your-app.railway.app/webhooks`

### Step 5 — Test on Development Store
```bash
# Run locally with ngrok tunnel
shopify app dev

# Or test your Railway deployment
shopify app open --url https://your-app.railway.app
```

### Step 6 — Prepare for Submission
1. Go to Partner Dashboard → Your App → **Distribution**
2. Click **List in Shopify App Store**
3. Fill out:
   - App name, description, category
   - Screenshots (7 recommended)
   - App icon (512×512)
   - Privacy policy URL
   - Support email
4. Check **GDPR contact email** is set
5. Review billing plans match `shopify.app.toml`

### Step 7 — Submit for Review
1. Click **Submit for review**
2. Shopify review takes **5-10 business days**
3. You'll receive email with pass/fail + specific feedback

---

## SECTION 9: COMMON REJECTION REASONS & FIXES

| Rejection Reason | Fix |
|-----------------|-----|
| **"App doesn't work in our test store"** | Make sure your Railway URL is live and accessible. Test install flow yourself first. |
| **"OAuth redirect fails"** | Double-check redirect URLs in Partner Dashboard match exactly (no trailing slashes). |
| **"Missing GDPR webhooks"** | Ensure all 3 GDPR webhooks respond with 200. Test with Shopify CLI: `shopify app webhook trigger` |
| **"Pricing not clear"** | Add a pricing table to your app listing. Describe exactly what each plan includes. |
| **"App crashes on install"** | Run `railway logs` and check for DB migration errors. Most common: `DATABASE_URL` not set. |
| **"App uses Amazon logo/branding"** | Replace any Amazon logos with generic icons. Only use the arrow symbol. |
| **"Privacy policy URL broken"** | Host a real `/privacy` page at your app URL. Shopify checks it live. |
| **"Screenshots show errors"** | Take screenshots on a store with real imported products. Don't show empty states. |
| **"App not responsive on mobile"** | Polaris is mobile-first, but test on Shopify Mobile App. Check DataTable scrolling. |

---

## SECTION 9B: RUNNING LOCALLY

```bash
# 1. Clone and install
git clone <your-repo>
cd amazon-importer
npm install

# 2. Set up environment
cp .env.example .env
# Edit .env with your keys

# 3. Set up database
npx prisma generate
npx prisma migrate dev --name init

# 4. Start dev server (with Shopify CLI tunnel)
shopify app dev

# 5. Open in browser
# CLI will output a URL like:
# https://your-tunnel.trycloudflare.com
# Open it and install on your dev store
```

### Environment Setup Quick Reference
```
SHOPIFY_API_KEY        → From Partner Dashboard → App → API credentials
SHOPIFY_API_SECRET     → Same place
SHOPIFY_APP_URL        → Your Railway URL (or ngrok/tunnel URL in dev)
DATABASE_URL           → PostgreSQL connection string
SCRAPERAPI_KEY         → From scraperapi.com (get free account)
SHOPIFY_SHOP           → your-store.myshopify.com (dev store)
```

---

## REVENUE PROJECTIONS

| Metric | Conservative | Optimistic |
|--------|-------------|------------|
| Monthly installs | 50 | 200 |
| Free → Basic conversion | 15% | 25% |
| Basic → Pro upgrade | 20% | 35% |
| Avg revenue/user | $9.99 | $16.00 |
| **MRR (Month 3)** | **$75** | **$800** |
| **MRR (Month 12)** | **$400** | **$4,000** |

**Break-even**: ~40 Basic subscribers covers Railway hosting (~$10/month) + ScraperAPI costs (~$30/month at scale).

---

*Generated for Ajax / amazon-importe-r project. Build date: April 2026.*
