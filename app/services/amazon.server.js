// app/services/amazon.server.js
// Uses ScraperAPI structured endpoint — returns clean JSON, no HTML parsing

const SCRAPER_BASE = "https://api.scraperapi.com";

/**
 * Extract ASIN from various Amazon URL formats:
 * - /dp/B08N5WRWNW
 * - /gp/product/B08N5WRWNW
 * - /product/B08N5WRWNW
 * - Just the ASIN string itself
 */
export function extractASIN(input) {
  input = input.trim();
  
  // Already a bare ASIN (10 chars, alphanumeric starting with B or a number)
  if (/^[A-Z0-9]{10}$/.test(input)) return input;
  
  // Try URL patterns
  const patterns = [
    /\/dp\/([A-Z0-9]{10})/,
    /\/gp\/product\/([A-Z0-9]{10})/,
    /\/product\/([A-Z0-9]{10})/,
    /\/([A-Z0-9]{10})(?:\/|\?|$)/,
    /asin=([A-Z0-9]{10})/,
  ];
  
  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match) return match[1];
  }
  
  return null;
}

/**
 * Detect Amazon marketplace from URL
 */
export function detectMarketplace(url) {
  const marketplaces = {
    "amazon.com": "us",
    "amazon.co.uk": "uk",
    "amazon.de": "de",
    "amazon.fr": "fr",
    "amazon.es": "es",
    "amazon.it": "it",
    "amazon.ca": "ca",
    "amazon.com.au": "au",
    "amazon.co.jp": "jp",
  };
  
  for (const [domain, code] of Object.entries(marketplaces)) {
    if (url.includes(domain)) return code;
  }
  return "us";
}

/**
 * Scrape a single Amazon product by URL using ScraperAPI structured endpoint
 * Returns normalized product data ready for Shopify
 */
export async function scrapeProduct(url, apiKey) {
  const asin = extractASIN(url);
  if (!asin) throw new Error(`Could not extract ASIN from URL: ${url}`);
  
  const country = detectMarketplace(url);
  
  const endpoint = `${SCRAPER_BASE}/structured/amazon/product`;
  const params = new URLSearchParams({
    api_key: apiKey,
    asin,
    country,
  });
  
  const res = await fetch(`${endpoint}?${params}`, {
    signal: AbortSignal.timeout(30000), // 30s timeout
  });
  
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`ScraperAPI error ${res.status}: ${text}`);
  }
  
  const data = await res.json();
  
  if (data.error) {
    throw new Error(`Scraping failed: ${data.error}`);
  }
  
  return normalizeProduct(data, url, asin);
}

/**
 * Normalize ScraperAPI response to our standard format
 */
function normalizeProduct(raw, originalUrl, asin) {
  // Price: ScraperAPI returns string like "$24.99" or number
  const parsePrice = (val) => {
    if (!val) return 0;
    if (typeof val === "number") return val;
    const cleaned = String(val).replace(/[^0-9.]/g, "");
    return parseFloat(cleaned) || 0;
  };
  
  // Images: ScraperAPI returns main_image and images array
  const images = [];
  if (raw.main_image) images.push(raw.main_image);
  if (raw.images && Array.isArray(raw.images)) {
    raw.images.forEach((img) => {
      const src = img.link || img.url || img;
      if (typeof src === "string" && !images.includes(src)) {
        images.push(src);
      }
    });
  }
  
  // Variants: ScraperAPI returns variants array
  const variants = [];
  if (raw.variants && Array.isArray(raw.variants) && raw.variants.length > 0) {
    raw.variants.forEach((v) => {
      variants.push({
        title: v.title || v.name || "Default Title",
        asin: v.asin || asin,
        price: parsePrice(v.price || raw.price),
        available: v.is_available !== false,
        image: v.image || null,
      });
    });
  }
  
  // Bullet points → description HTML
  const bullets = raw.feature_bullets || raw.features || [];
  const descriptionHtml = buildDescription(raw.description, bullets);
  
  return {
    asin,
    title: raw.name || raw.title || "Amazon Product",
    brand: raw.brand || null,
    price: parsePrice(raw.price || raw.pricing),
    compareAtPrice: parsePrice(raw.was_price || raw.original_price),
    images: images.slice(0, 10), // max 10 images
    description: descriptionHtml,
    bullets,
    rating: parseFloat(raw.rating) || null,
    totalReviews: parseInt(raw.reviews_total || raw.total_reviews) || 0,
    variants: variants.length > 0 ? variants : null,
    category: raw.category || null,
    originalUrl,
    marketplace: detectMarketplace(originalUrl),
  };
}

/**
 * Build clean HTML description from raw description + bullet points
 */
function buildDescription(rawDesc, bullets) {
  let html = "";
  
  if (bullets && bullets.length > 0) {
    html += "<ul>\n";
    bullets.forEach((b) => {
      html += `  <li>${escapeHtml(b)}</li>\n`;
    });
    html += "</ul>\n";
  }
  
  if (rawDesc) {
    html += `<p>${escapeHtml(rawDesc)}</p>`;
  }
  
  return html || "<p>No description available.</p>";
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Scrape multiple products (for bulk import)
 * Returns array of { url, product?, error? }
 */
export async function scrapeMultiple(urls, apiKey, onProgress) {
  const results = [];
  
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    try {
      const product = await scrapeProduct(url, apiKey);
      results.push({ url, product });
      if (onProgress) onProgress(i + 1, urls.length, null);
      // Small delay to avoid rate limits
      if (i < urls.length - 1) await sleep(500);
    } catch (error) {
      results.push({ url, error: error.message });
      if (onProgress) onProgress(i + 1, urls.length, error.message);
    }
  }
  
  return results;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
