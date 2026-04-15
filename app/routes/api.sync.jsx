// app/routes/api.sync.jsx
// POST /api/sync — manually sync a product's price/data from Amazon

import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";
import { scrapeProduct } from "../services/amazon.server";
import { updateShopifyProduct } from "../services/shopify-product.server";

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;

  const body = await request.json();
  const { productId } = body;

  const product = await prisma.importedProduct.findFirst({
    where: { id: productId, shop, status: "active" },
  });

  if (!product) {
    return json({ error: "Product not found" }, { status: 404 });
  }

  const settings = await prisma.settings.findUnique({ where: { shop } });
  if (!settings?.scraperApiKey) {
    return json({ error: "ScraperAPI key not configured" }, { status: 400 });
  }

  try {
    // Scrape fresh Amazon data
    const amazonProduct = await scrapeProduct(
      product.amazonUrl,
      settings.scraperApiKey
    );

    // Update Shopify product
    const result = await updateShopifyProduct(
      admin.graphql,
      product.shopifyId,
      amazonProduct,
      settings
    );

    // Update our DB
    await prisma.importedProduct.update({
      where: { id: productId },
      data: {
        title: amazonProduct.title,
        amazonPrice: amazonProduct.price,
        shopifyPrice: result.shopifyPrice,
        imageUrl: amazonProduct.images?.[0] || product.imageUrl,
        rating: amazonProduct.rating,
        totalReviews: amazonProduct.totalReviews,
        lastSyncAt: new Date(),
        syncStatus: "ok",
        nextSyncAt: product.autoSync
          ? new Date(Date.now() + 24 * 60 * 60 * 1000)
          : null,
      },
    });

    return json({ success: true, newPrice: result.shopifyPrice });
  } catch (err) {
    await prisma.importedProduct.update({
      where: { id: productId },
      data: { syncStatus: "error" },
    });
    return json({ error: err.message }, { status: 500 });
  }
};
