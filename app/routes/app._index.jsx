// app/routes/app._index.jsx
import { useLoaderData, useNavigate } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  Text,
  Button,
  Badge,
  DataTable,
  EmptyState,
  InlineGrid,
  Box,
  BlockStack,
  InlineStack,
  Thumbnail,
  Link,
  Banner,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";
import { json } from "@remix-run/node";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  // Stats
  const [total, synced, recentJobs, recentProducts, settings] =
    await Promise.all([
      prisma.importedProduct.count({ where: { shop, status: "active" } }),
      prisma.importedProduct.count({
        where: { shop, status: "active", autoSync: true },
      }),
      prisma.importJob.findMany({
        where: { shop },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.importedProduct.findMany({
        where: { shop, status: "active" },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.settings.findUnique({ where: { shop } }),
    ]);

  return json({
    stats: { total, synced },
    recentJobs,
    recentProducts,
    hasApiKey: !!settings?.scraperApiKey,
    shop,
  });
};

export default function Dashboard() {
  const { stats, recentProducts, recentJobs, hasApiKey } = useLoaderData();
  const navigate = useNavigate();

  const productRows = recentProducts.map((p) => [
    <InlineStack gap="200" blockAlign="center" key={p.id}>
      {p.imageUrl && (
        <Thumbnail
          source={p.imageUrl}
          alt={p.title}
          size="small"
        />
      )}
      <BlockStack gap="050">
        <Text variant="bodyMd" fontWeight="medium" as="span">
          {p.title.length > 50 ? p.title.slice(0, 50) + "..." : p.title}
        </Text>
        <Text variant="bodySm" tone="subdued" as="span">
          ASIN: {p.asin}
        </Text>
      </BlockStack>
    </InlineStack>,
    <Text variant="bodyMd" as="span" key={`price-${p.id}`}>
      ${p.shopifyPrice?.toFixed(2)}
    </Text>,
    <Badge
      key={`sync-${p.id}`}
      tone={p.autoSync ? "success" : "subdued"}
    >
      {p.autoSync ? "Auto-sync" : "Manual"}
    </Badge>,
    <Text variant="bodyMd" as="span" tone="subdued" key={`date-${p.id}`}>
      {new Date(p.createdAt).toLocaleDateString()}
    </Text>,
  ]);

  return (
    <Page
      title="Amazon Importer"
      subtitle="Import and sync Amazon products to your store"
      primaryAction={{
        content: "Import Products",
        onAction: () => navigate("/app/import"),
      }}
      secondaryActions={[
        {
          content: "View All Products",
          onAction: () => navigate("/app/products"),
        },
      ]}
    >
      <Layout>
        {!hasApiKey && (
          <Layout.Section>
            <Banner
              title="Setup required"
              tone="warning"
              action={{
                content: "Go to Settings",
                onAction: () => navigate("/app/settings"),
              }}
            >
              <p>
                Add your ScraperAPI key in Settings to start importing Amazon
                products.
              </p>
            </Banner>
          </Layout.Section>
        )}

        {/* Stats Cards */}
        <Layout.Section>
          <InlineGrid columns={3} gap="400">
            <Card>
              <BlockStack gap="200">
                <Text variant="headingLg" as="h2" alignment="center">
                  {stats.total}
                </Text>
                <Text
                  variant="bodyMd"
                  tone="subdued"
                  as="p"
                  alignment="center"
                >
                  Products Imported
                </Text>
                <Box paddingBlockStart="200">
                  <Button
                    variant="plain"
                    onClick={() => navigate("/app/products")}
                    fullWidth
                  >
                    View all
                  </Button>
                </Box>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="200">
                <Text variant="headingLg" as="h2" alignment="center">
                  {stats.synced}
                </Text>
                <Text
                  variant="bodyMd"
                  tone="subdued"
                  as="p"
                  alignment="center"
                >
                  Auto-Synced
                </Text>
                <Box paddingBlockStart="200">
                  <Button variant="plain" fullWidth disabled>
                    Active syncs
                  </Button>
                </Box>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="200">
                <Text variant="headingLg" as="h2" alignment="center">
                  {stats.total - stats.synced}
                </Text>
                <Text
                  variant="bodyMd"
                  tone="subdued"
                  as="p"
                  alignment="center"
                >
                  Manual Only
                </Text>
                <Box paddingBlockStart="200">
                  <Button
                    variant="plain"
                    onClick={() => navigate("/app/import")}
                    fullWidth
                  >
                    Import more
                  </Button>
                </Box>
              </BlockStack>
            </Card>
          </InlineGrid>
        </Layout.Section>

        {/* Recent Products */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <InlineStack align="space-between">
                <Text variant="headingMd" as="h2">
                  Recent Imports
                </Text>
                <Button
                  variant="plain"
                  onClick={() => navigate("/app/products")}
                >
                  View all
                </Button>
              </InlineStack>

              {recentProducts.length === 0 ? (
                <EmptyState
                  heading="No products imported yet"
                  action={{
                    content: "Import your first product",
                    onAction: () => navigate("/app/import"),
                  }}
                  image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                >
                  <p>
                    Paste any Amazon product URL to import it to your store.
                  </p>
                </EmptyState>
              ) : (
                <DataTable
                  columnContentTypes={["text", "text", "text", "text"]}
                  headings={["Product", "Price", "Sync", "Imported"]}
                  rows={productRows}
                  hoverable
                />
              )}
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Quick Actions */}
        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                Quick Actions
              </Text>
              <BlockStack gap="200">
                <Button
                  fullWidth
                  onClick={() => navigate("/app/import")}
                  variant="primary"
                >
                  + Import Single Product
                </Button>
                <Button
                  fullWidth
                  onClick={() =>
                    navigate("/app/import?mode=bulk")
                  }
                >
                  Import Bulk (multiple URLs)
                </Button>
                <Button
                  fullWidth
                  onClick={() => navigate("/app/settings")}
                  variant="plain"
                >
                  ⚙️ Configure Settings
                </Button>
              </BlockStack>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
