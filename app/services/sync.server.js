// app/services/sync.server.js
// Background sync scheduler — runs on server startup
// Finds products due for sync and updates them from Amazon

import cron from "node-cron";
import { prisma } from "../db.server.js";
import { scrapeProduct } from "./amazon.server.js";

let schedulerStarted = false;

/**
 * Start the background sync scheduler.
 * Call once from server entry point.
 * Runs every hour, checks for products due for sync.
 */
export function startSyncScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  console.log("[Sync] Scheduler started — checking every hour");

  // Run every hour
  cron.schedule("0 * * * *", async () => {
    console.log("[Sync] Running scheduled sync check...");
    await runDueSync();
  });
}

/**
 * Find all products due for sync across all shops and sync them.
 * "Due" = autoSync=true AND nextSyncAt <= now
 */
async function runDueSync() {
  const now = new Date();

  const dueProducts = await prisma.importedProduct.findMany({
    where: {
      autoSync: true,
      status: "active",
      nextSyncAt: { lte: now },
    },
    take: 100, // Safety cap — process max 100 per run
    orderBy: { nextSyncAt: "asc" },
  });

  if (dueProducts.length === 0) {
    console.log("[Sync] No products due for sync.");
    return;
  }

  console.log(`[Sync] ${dueProducts.length} products due for sync.`);

  // Group by shop to reuse API keys efficiently
  const byShop = {};
  for (const p of dueProducts) {
    if (!byShop[p.shop]) byShop[p.shop] = [];
    byShop[p.shop].push(p);
  }

  for (const [shop, products] of Object.entries(byShop)) {
    const settings = await prisma.settings.findUnique({ where: { shop } });
    if (!settings?.scraperApiKey || !settings.syncEnabled) {
      // Skip this shop — no key or sync disabled
      continue;
    }

    for (const product of products) {
      await syncProduct(product, settings);
      // Small delay to avoid rate limits
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  console.log("[Sync] Sync run complete.");
}

/**
 * Sync a single product's price + data from Amazon
 */
async function syncProduct(product, settings) {
  try {
    const amazonData = await scrapeProduct(product.amazonUrl, settings.scraperApiKey);
    const newPrice = calculateMarkup(amazonData.price, settings);

    // Update our DB record
    await prisma.importedProduct.update({
      where: { id: product.id },
      data: {
        title: amazonData.title,
        amazonPrice: amazonData.price,
        shopifyPrice: newPrice,
        imageUrl: amazonData.images?.[0] || product.imageUrl,
        rating: amazonData.rating,
        totalReviews: amazonData.totalReviews,
        lastSyncAt: new Date(),
        syncStatus: "ok",
        nextSyncAt: getNextSyncDate(product.syncFrequency),
      },
    });

    // Note: We'd need a separate admin API call to update Shopify prices.
    // In production, use a queue with stored access tokens per shop.
    // For MVP, manual sync via UI is the primary path.

    console.log(`[Sync] ✅ Synced ${product.asin} for ${product.shop}`);
  } catch (err) {
    console.error(`[Sync] ❌ Failed to sync ${product.asin}:`, err.message);

    await prisma.importedProduct.update({
      where: { id: product.id },
      data: {
        syncStatus: "error",
        // Retry in 4h on failure
        nextSyncAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
      },
    });
  }
}

function calculateMarkup(price, settings) {
  if (!price) return 0;
  if (settings.markupType === "fixed") {
    return parseFloat((price + settings.defaultMarkup).toFixed(2));
  }
  return parseFloat((price * (1 + settings.defaultMarkup / 100)).toFixed(2));
}

function getNextSyncDate(frequency) {
  const ms = {
    hourly: 1 * 60 * 60 * 1000,
    daily: 24 * 60 * 60 * 1000,
    weekly: 7 * 24 * 60 * 60 * 1000,
  };
  return new Date(Date.now() + (ms[frequency] || ms.daily));
}
