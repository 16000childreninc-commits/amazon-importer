// app/routes/app.import.jsx
import { useState, useCallback, useEffect } from "react";
import { useLoaderData, useFetcher, useSearchParams } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  TextField,
  Button,
  Text,
  Banner,
  ProgressBar,
  Badge,
  Select,
  InlineStack,
  BlockStack,
  Box,
  Divider,
  Modal,
  Thumbnail,
  DataTable,
  Spinner,
  ChoiceList,
  InlineGrid,
  List,
} from "@shopify/polaris";
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";
import { getCollections } from "../services/shopify-product.server";

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;

  const [settings, collections] = await Promise.all([
    prisma.settings.findUnique({ where: { shop } }),
    getCollections(admin.graphql),
  ]);

  return json({
    settings: settings || {},
    collections: collections.map((c) => ({
      label: `${c.title} (${c.productsCount?.count || 0} products)`,
      value: c.id,
    })),
    hasApiKey: !!settings?.scraperApiKey,
  });
};

export default function ImportPage() {
  const { settings, collections, hasApiKey } = useLoaderData();
  const [searchParams] = useSearchParams();
  const fetcher = useFetcher();

  // Mode
  const [mode, setMode] = useState(
    searchParams.get("mode") === "bulk" ? ["bulk"] : ["single"]
  );

  // Single URL
  const [singleUrl, setSingleUrl] = useState("");

  // Bulk URLs
  const [bulkUrls, setBulkUrls] = useState([""]);

  // Settings
  const [markup, setMarkup] = useState(String(settings.defaultMarkup || 20));
  const [markupType, setMarkupType] = useState(
    settings.markupType || "percent"
  );
  const [collectionId, setCollectionId] = useState(
    settings.defaultCollId || ""
  );
  const [affiliateTag, setAffiliateTag] = useState(
    settings.affiliateTag || ""
  );
  const [autoSync, setAutoSync] = useState(false);

  // Preview modal
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [previewing, setPreviewing] = useState(false);

  // Import state
  const [importing, setImporting] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState(null);
  const [importResult, setImportResult] = useState(null);

  const isBulk = mode[0] === "bulk";

  // Poll job status
  useEffect(() => {
    if (!jobId || jobStatus?.status === "done" || jobStatus?.status === "failed") return;
    const interval = setInterval(async () => {
      const res = await fetch(`/api/import/${jobId}`);
      const data = await res.json();
      setJobStatus(data);
      if (data.status === "done" || data.status === "failed") {
        setImporting(false);
        setImportResult(data);
        clearInterval(interval);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [jobId, jobStatus?.status]);

  const addBulkUrl = () => setBulkUrls([...bulkUrls, ""]);
  const removeBulkUrl = (i) =>
    setBulkUrls(bulkUrls.filter((_, idx) => idx !== i));
  const updateBulkUrl = (i, val) => {
    const updated = [...bulkUrls];
    updated[i] = val;
    setBulkUrls(updated);
  };

  const getImportConfig = () => ({
    markup: parseFloat(markup) || 0,
    markupType,
    collectionId: collectionId || null,
    affiliateTag: affiliateTag || null,
    autoSync,
  });

  const handlePreview = async () => {
    if (!singleUrl.trim()) return;
    setPreviewing(true);
    setPreviewOpen(true);
    try {
      const res = await fetch("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: singleUrl, ...getImportConfig() }),
      });
      const data = await res.json();
      setPreviewData(data);
    } catch (e) {
      setPreviewData({ error: e.message });
    } finally {
      setPreviewing(false);
    }
  };

  const handleImport = async (urls) => {
    setImporting(true);
    setJobId(null);
    setJobStatus(null);
    setImportResult(null);

    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls, ...getImportConfig() }),
      });
      const data = await res.json();
      if (data.jobId) {
        setJobId(data.jobId);
        setJobStatus({ status: "pending", total: urls.length, completed: 0 });
      } else if (data.error) {
        setImportResult({ error: data.error });
        setImporting(false);
      }
    } catch (e) {
      setImportResult({ error: e.message });
      setImporting(false);
    }
  };

  const handleSingleImport = () => {
    if (!singleUrl.trim()) return;
    handleImport([singleUrl.trim()]);
  };

  const handleBulkImport = () => {
    const validUrls = bulkUrls.filter((u) => u.trim());
    if (validUrls.length === 0) return;
    handleImport(validUrls);
  };

  const handleConfirmPreviewImport = () => {
    setPreviewOpen(false);
    handleImport([singleUrl.trim()]);
  };

  const progressPercent =
    jobStatus && jobStatus.total > 0
      ? Math.round((jobStatus.completed / jobStatus.total) * 100)
      : 0;

  const collectionOptions = [
    { label: "No collection (none)", value: "" },
    ...collections,
  ];

  return (
    <Page
      title="Import Amazon Products"
      subtitle="Paste Amazon URLs to import products to your Shopify store"
      backAction={{ content: "Dashboard", url: "/app" }}
    >
      <Layout>
        {!hasApiKey && (
          <Layout.Section>
            <Banner
              title="ScraperAPI key required"
              tone="critical"
              action={{ content: "Add API key", url: "/app/settings" }}
            >
              You need to add your ScraperAPI key in Settings before importing.
            </Banner>
          </Layout.Section>
        )}

        {/* Import Mode Toggle */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <ChoiceList
                title="Import mode"
                choices={[
                  { label: "Single product (one URL)", value: "single" },
                  { label: "Bulk import (multiple URLs)", value: "bulk" },
                ]}
                selected={mode}
                onChange={setMode}
              />
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* URL Input */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                {isBulk ? "Amazon Product URLs" : "Amazon Product URL"}
              </Text>

              {!isBulk ? (
                <BlockStack gap="300">
                  <TextField
                    label="Amazon URL"
                    value={singleUrl}
                    onChange={setSingleUrl}
                    placeholder="https://www.amazon.com/dp/B08N5WRWNW"
                    autoComplete="off"
                    disabled={importing}
                  />
                  <InlineStack gap="200">
                    <Button
                      onClick={handlePreview}
                      disabled={!singleUrl.trim() || !hasApiKey || importing}
                    >
                      Preview First
                    </Button>
                    <Button
                      variant="primary"
                      onClick={handleSingleImport}
                      disabled={!singleUrl.trim() || !hasApiKey || importing}
                      loading={importing}
                    >
                      Import Now →
                    </Button>
                  </InlineStack>
                </BlockStack>
              ) : (
                <BlockStack gap="300">
                  {bulkUrls.map((url, i) => (
                    <InlineStack key={i} gap="200" blockAlign="end">
                      <Box width="100%">
                        <TextField
                          label={i === 0 ? "Amazon URLs (one per line)" : undefined}
                          value={url}
                          onChange={(v) => updateBulkUrl(i, v)}
                          placeholder={`https://www.amazon.com/dp/... (URL ${i + 1})`}
                          autoComplete="off"
                          disabled={importing}
                        />
                      </Box>
                      {bulkUrls.length > 1 && (
                        <Button
                          onClick={() => removeBulkUrl(i)}
                          tone="critical"
                          variant="plain"
                          disabled={importing}
                        >
                          Remove
                        </Button>
                      )}
                    </InlineStack>
                  ))}
                  <InlineStack gap="200">
                    <Button
                      onClick={addBulkUrl}
                      disabled={importing || bulkUrls.length >= 20}
                    >
                      + Add URL
                    </Button>
                    <Text variant="bodySm" tone="subdued" as="span">
                      {bulkUrls.filter((u) => u.trim()).length} / 20 URLs added
                    </Text>
                  </InlineStack>
                  <Button
                    variant="primary"
                    onClick={handleBulkImport}
                    disabled={
                      !bulkUrls.some((u) => u.trim()) ||
                      !hasApiKey ||
                      importing
                    }
                    loading={importing}
                    fullWidth
                  >
                    Import {bulkUrls.filter((u) => u.trim()).length} Products →
                  </Button>
                </BlockStack>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Import Settings */}
        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                Import Settings
              </Text>

              <InlineGrid columns={2} gap="300">
                <TextField
                  label="Price markup"
                  type="number"
                  value={markup}
                  onChange={setMarkup}
                  suffix={markupType === "percent" ? "%" : "$"}
                  min="0"
                />
                <Select
                  label="Markup type"
                  options={[
                    { label: "Percentage (%)", value: "percent" },
                    { label: "Fixed ($)", value: "fixed" },
                  ]}
                  value={markupType}
                  onChange={setMarkupType}
                />
              </InlineGrid>

              <Select
                label="Add to collection"
                options={collectionOptions}
                value={collectionId}
                onChange={setCollectionId}
              />

              <TextField
                label="Amazon Affiliate Tag"
                value={affiliateTag}
                onChange={setAffiliateTag}
                placeholder="your-tag-20"
                helpText="Optional. Add your Amazon Associates tag."
                autoComplete="off"
              />

              <ChoiceList
                title="Auto-sync"
                choices={[
                  { label: "Enable daily price sync for imported products", value: "true" },
                ]}
                selected={autoSync ? ["true"] : []}
                onChange={(v) => setAutoSync(v.includes("true"))}
              />
            </BlockStack>
          </Card>

          {/* Profit Calculator */}
          {singleUrl && !isBulk && (
            <Box paddingBlockStart="400">
              <Card>
                <BlockStack gap="300">
                  <Text variant="headingMd" as="h2">
                    Price Preview
                  </Text>
                  <Text variant="bodySm" tone="subdued" as="p">
                    With {markup}{markupType === "percent" ? "%" : "$"} markup:
                  </Text>
                  {previewData?.price && (
                    <BlockStack gap="100">
                      <InlineStack align="space-between">
                        <Text as="span" tone="subdued">Amazon price:</Text>
                        <Text as="span">${previewData.price.toFixed(2)}</Text>
                      </InlineStack>
                      <InlineStack align="space-between">
                        <Text as="span" tone="subdued">Your price:</Text>
                        <Text as="span" fontWeight="bold">
                          ${(
                            markupType === "percent"
                              ? previewData.price * (1 + parseFloat(markup) / 100)
                              : previewData.price + parseFloat(markup)
                          ).toFixed(2)}
                        </Text>
                      </InlineStack>
                    </BlockStack>
                  )}
                </BlockStack>
              </Card>
            </Box>
          )}
        </Layout.Section>

        {/* Import Progress */}
        {(importing || importResult) && (
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  Import Progress
                </Text>

                {importing && jobStatus && (
                  <BlockStack gap="300">
                    <ProgressBar
                      progress={progressPercent}
                      tone={progressPercent === 100 ? "success" : "highlight"}
                    />
                    <Text variant="bodySm" tone="subdued" as="p">
                      {jobStatus.completed} / {jobStatus.total} products
                      imported...
                    </Text>
                  </BlockStack>
                )}

                {importing && !jobStatus && (
                  <InlineStack gap="200" blockAlign="center">
                    <Spinner size="small" />
                    <Text as="span">Starting import...</Text>
                  </InlineStack>
                )}

                {importResult && !importing && (
                  <BlockStack gap="200">
                    {importResult.error ? (
                      <Banner tone="critical" title="Import failed">
                        {importResult.error}
                      </Banner>
                    ) : (
                      <Banner
                        tone="success"
                        title={`Import complete! ${importResult.completed} product${importResult.completed !== 1 ? "s" : ""} imported.`}
                        action={{ content: "View Products", url: "/app/products" }}
                      >
                        {importResult.failed > 0 && (
                          <p>{importResult.failed} products failed to import.</p>
                        )}
                      </Banner>
                    )}
                  </BlockStack>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>
        )}
      </Layout>

      {/* Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Product Preview"
        primaryAction={{
          content: "Import This Product",
          onAction: handleConfirmPreviewImport,
          loading: importing,
          disabled: !previewData || !!previewData.error,
        }}
        secondaryActions={[
          {
            content: "Cancel",
            onAction: () => setPreviewOpen(false),
          },
        ]}
        large
      >
        <Modal.Section>
          {previewing && (
            <InlineStack gap="200" blockAlign="center">
              <Spinner size="small" />
              <Text as="span">Fetching Amazon data...</Text>
            </InlineStack>
          )}

          {previewData?.error && (
            <Banner tone="critical" title="Failed to fetch product">
              {previewData.error}
            </Banner>
          )}

          {previewData && !previewData.error && !previewing && (
            <BlockStack gap="400">
              <InlineGrid columns={["oneThird", "twoThirds"]} gap="400">
                <Box>
                  {previewData.images?.[0] && (
                    <img
                      src={previewData.images[0]}
                      alt={previewData.title}
                      style={{ width: "100%", borderRadius: "8px" }}
                    />
                  )}
                </Box>
                <BlockStack gap="300">
                  <Text variant="headingMd" as="h3">
                    {previewData.title}
                  </Text>
                  {previewData.brand && (
                    <Text tone="subdued" as="p">
                      Brand: {previewData.brand}
                    </Text>
                  )}
                  <InlineStack gap="400">
                    <BlockStack gap="050">
                      <Text tone="subdued" as="span">Amazon price</Text>
                      <Text variant="headingMd" as="span">
                        ${previewData.price?.toFixed(2)}
                      </Text>
                    </BlockStack>
                    <BlockStack gap="050">
                      <Text tone="subdued" as="span">Your price</Text>
                      <Text variant="headingMd" tone="success" as="span">
                        ${(
                          markupType === "percent"
                            ? previewData.price * (1 + parseFloat(markup) / 100)
                            : previewData.price + parseFloat(markup)
                        ).toFixed(2)}
                      </Text>
                    </BlockStack>
                  </InlineStack>
                  {previewData.rating && (
                    <Text as="p">
                      ⭐ {previewData.rating} ({previewData.totalReviews?.toLocaleString()} reviews)
                    </Text>
                  )}
                  {previewData.variants && (
                    <Badge>{previewData.variants.length} variants</Badge>
                  )}
                </BlockStack>
              </InlineGrid>

              {previewData.bullets?.length > 0 && (
                <Box>
                  <Text variant="headingSm" as="h4">Key Features</Text>
                  <List>
                    {previewData.bullets.slice(0, 5).map((b, i) => (
                      <List.Item key={i}>{b}</List.Item>
                    ))}
                  </List>
                </Box>
              )}
            </BlockStack>
          )}
        </Modal.Section>
      </Modal>
    </Page>
  );
}
