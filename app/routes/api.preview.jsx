// app/routes/api.preview.jsx
// POST /api/preview — scrape Amazon product without importing (for preview modal)

import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";
import { scrapeProduct } from "../services/amazon.server";

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const body = await request.json();
  const { url } = body;

  if (!url) return json({ error: "URL required" }, { status: 400 });

  const settings = await prisma.settings.findUnique({ where: { shop } });
  if (!settings?.scraperApiKey) {
    return json({ error: "ScraperAPI key not configured" }, { status: 400 });
  }

  try {
    const product = await scrapeProduct(url, settings.scraperApiKey);
    return json(product);
  } catch (err) {
    return json({ error: err.message }, { status: 500 });
  }
};
