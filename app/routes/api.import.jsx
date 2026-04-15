// app/routes/api.import.jsx
// POST /api/import — start an import job
// GET  /api/import/:jobId — poll job status

import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";
import { scrapeProduct } from "../services/amazon.server";
import {
  createShopifyProduct,
} from "../services/shopify-product.server";

// GET /api/import/:jobId
export const loader = async ({ request, params }) => {
  const { session } = await authenticate.admin(request);
  const { jobId } = params;

  const job = await prisma.importJob.findFirst({
    where: { id: jobId, shop: session.shop },
  });

  if (!job) return json({ error: "Job not found" }, { status: 404 });

  return json({
    jobId: job.id,
    status: job.status,
    total: job.total,
    completed: job.completed,
    failed: job.failed,
    errors: job.errors,
  });
};

// POST /api/import — kick off import
export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;

  const body = await request.json();
  const {
    urls,
    markup = 20,
    markupType = "percent",
    collectionId,
    affiliateTag,
    autoSync = false,
  } = body;

  if (!urls || !Array.isArray(urls) || urls.length === 0) {
    return json({ error: "No URLs provided" }, { status: 400 });
  }

  // Get ScraperAPI key
  const settings = await prisma.settings.findUnique({ where: { shop } });
  if (!settings?.scraperApiKey) {
    return json({ error: "ScraperAPI key not configured" }, { status: 400 });
  }

  // Create job record
  const job = await prisma.importJob.create({
    data: {
      shop,
      urls,
      status: "running",
      total: urls.length,
      completed: 0,
      failed: 0,
    },
  });

  // Process imports asynchronously (fire and forget)
  processImportJob({
    job,
    urls,
    shop,
    apiKey: settings.scraperApiKey,
    importSettings: { defaultMarkup: markup, markupType, defaultCollId: collectionId, affiliateTag },
    autoSync,
    graphql: admin.graphql,
  }).catch(console.error);

  return json({ jobId: job.id });
};

async function processImportJob({
  job,
  urls,
  shop,
  apiKey,
  importSettings,
  autoSync,
  graphql,
}) {
  const errors = [];
  let completed = 0;
  let failed = 0;

  for (const url of urls) {
    try {
      // Scrape Amazon product
      const amazonProduct = await scrapeProduct(url, apiKey);

      // Create Shopify product
      const result = await createShopifyProduct(
        graphql,
        amazonProduct,
        importSettings
      );

      // Save to our DB
      await prisma.importedProduct.upsert({
        where: { shopifyId: result.shopifyId },
        create: {
          shop,
          shopifyId: result.shopifyId,
          asin: amazonProduct.asin,
          amazonUrl: url,
          title: amazonProduct.title,
          amazonPrice: amazonProduct.price,
          shopifyPrice: result.shopifyPrice,
          imageUrl: amazonProduct.images?.[0] || null,
          brand: amazonProduct.brand,
          rating: amazonProduct.rating,
          totalReviews: amazonProduct.totalReviews,
          variantCount: amazonProduct.variants?.length || 1,
          affiliateTag: importSettings.affiliateTag || null,
          autoSync,
          status: "active",
          lastSyncAt: new Date(),
          nextSyncAt: autoSync
            ? new Date(Date.now() + 24 * 60 * 60 * 1000)
            : null,
        },
        update: {
          title: amazonProduct.title,
          amazonPrice: amazonProduct.price,
          shopifyPrice: result.shopifyPrice,
          imageUrl: amazonProduct.images?.[0] || null,
          lastSyncAt: new Date(),
        },
      });

      completed++;
    } catch (err) {
      failed++;
      errors.push({ url, error: err.message });
    }

    // Update job progress
    await prisma.importJob.update({
      where: { id: job.id },
      data: {
        completed,
        failed,
        errors,
      },
    });

    // Small delay between requests
    if (urls.indexOf(url) < urls.length - 1) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  // Mark job done
  await prisma.importJob.update({
    where: { id: job.id },
    data: {
      status: failed === urls.length ? "failed" : "done",
      completed,
      failed,
      errors,
    },
  });
}
