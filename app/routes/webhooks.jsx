// app/routes/webhooks.jsx
// Handles mandatory Shopify webhooks

import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";
import { json } from "@remix-run/node";

export const action = async ({ request }) => {
  const { topic, shop, session, admin, payload } =
    await authenticate.webhook(request);

  console.log(`[Webhook] ${topic} from ${shop}`);

  switch (topic) {
    case "APP_UNINSTALLED":
      // GDPR: Clean up all data for this shop
      await handleAppUninstalled(shop);
      break;

    case "PRODUCTS_DELETE":
      // Remove from our DB if product was deleted in Shopify
      await handleProductDeleted(shop, payload);
      break;

    case "CUSTOMERS_DATA_REQUEST":
      // GDPR: We don't store customer data, just acknowledge
      console.log(`[GDPR] Customer data request from ${shop}`);
      break;

    case "CUSTOMERS_REDACT":
      // GDPR: We don't store customer data, just acknowledge
      console.log(`[GDPR] Customer redact from ${shop}`);
      break;

    case "SHOP_REDACT":
      // GDPR: Shop data redact (48h after uninstall)
      await handleShopRedact(shop);
      break;

    default:
      console.log(`[Webhook] Unhandled topic: ${topic}`);
  }

  return new Response(null, { status: 200 });
};

async function handleAppUninstalled(shop) {
  try {
    // Mark all products as deleted (soft delete)
    await prisma.importedProduct.updateMany({
      where: { shop },
      data: { status: "deleted" },
    });
    // Delete sessions
    await prisma.session.deleteMany({ where: { shop } });
    console.log(`[APP_UNINSTALLED] Cleaned up data for ${shop}`);
  } catch (err) {
    console.error(`[APP_UNINSTALLED] Error for ${shop}:`, err);
  }
}

async function handleProductDeleted(shop, payload) {
  try {
    const productGid = `gid://shopify/Product/${payload.id}`;
    await prisma.importedProduct.updateMany({
      where: { shop, shopifyId: productGid },
      data: { status: "deleted" },
    });
  } catch (err) {
    console.error(`[PRODUCTS_DELETE] Error:`, err);
  }
}

async function handleShopRedact(shop) {
  try {
    // Hard delete all data 48h after uninstall
    await prisma.importedProduct.deleteMany({ where: { shop } });
    await prisma.importJob.deleteMany({ where: { shop } });
    await prisma.settings.deleteMany({ where: { shop } });
    console.log(`[SHOP_REDACT] Hard deleted all data for ${shop}`);
  } catch (err) {
    console.error(`[SHOP_REDACT] Error for ${shop}:`, err);
  }
}
