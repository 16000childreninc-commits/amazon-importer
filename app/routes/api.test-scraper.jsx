// app/routes/api.test-scraper.jsx
// POST /api/test-scraper — validate a ScraperAPI key before saving

import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

// Test ASIN — a common, always-available Amazon product
const TEST_ASIN = "B07FZ8S74R"; // Amazon Basics HDMI Cable

export const action = async ({ request }) => {
  await authenticate.admin(request);

  const body = await request.json();
  const { apiKey } = body;

  if (!apiKey) return json({ success: false, error: "No API key provided" });

  try {
    const url = `https://api.scraperapi.com/structured/amazon/product?api_key=${apiKey}&asin=${TEST_ASIN}&country=us`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      const text = await res.text();
      // Check for specific error messages
      if (text.includes("Invalid API key") || res.status === 403) {
        return json({ success: false, error: "Invalid API key" });
      }
      return json({ success: false, error: `API returned ${res.status}` });
    }

    const data = await res.json();

    if (data.error) {
      return json({ success: false, error: data.error });
    }

    // Check we got real product data
    if (!data.name && !data.title) {
      return json({ success: false, error: "No product data returned" });
    }

    return json({
      success: true,
      message: "API key is valid",
      credits: data.remaining_credits || null,
    });
  } catch (err) {
    if (err.name === "TimeoutError") {
      return json({ success: false, error: "Request timed out. Check your connection." });
    }
    return json({ success: false, error: err.message });
  }
};
