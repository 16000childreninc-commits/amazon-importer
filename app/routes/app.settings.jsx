// app/routes/app.settings.jsx
import { useState } from "react";
import { useLoaderData, useNavigate } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  TextField,
  Button,
  Text,
  Select,
  BlockStack,
  InlineStack,
  Banner,
  Toast,
  Frame,
  Divider,
  Box,
  ChoiceList,
  Badge,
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
      label: c.title,
      value: c.id,
    })),
  });
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const body = await request.formData();

  await prisma.settings.upsert({
    where: { shop },
    create: {
      shop,
      scraperApiKey: body.get("scraperApiKey") || "",
      defaultMarkup: parseFloat(body.get("defaultMarkup")) || 20,
      markupType: body.get("markupType") || "percent",
      defaultCollId: body.get("defaultCollId") || null,
      affiliateTag: body.get("affiliateTag") || null,
      syncEnabled: body.get("syncEnabled") === "true",
    },
    update: {
      scraperApiKey: body.get("scraperApiKey") || "",
      defaultMarkup: parseFloat(body.get("defaultMarkup")) || 20,
      markupType: body.get("markupType") || "percent",
      defaultCollId: body.get("defaultCollId") || null,
      affiliateTag: body.get("affiliateTag") || null,
      syncEnabled: body.get("syncEnabled") === "true",
    },
  });

  return json({ success: true });
};

export default function SettingsPage() {
  const { settings, collections } = useLoaderData();
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testingApi, setTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState(null);

  const [form, setForm] = useState({
    scraperApiKey: settings.scraperApiKey || "",
    defaultMarkup: String(settings.defaultMarkup ?? 20),
    markupType: settings.markupType || "percent",
    defaultCollId: settings.defaultCollId || "",
    affiliateTag: settings.affiliateTag || "",
    syncEnabled: settings.syncEnabled ? ["true"] : [],
  });

  const update = (key) => (val) => setForm((f) => ({ ...f, [key]: val }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        formData.append(k, Array.isArray(v) ? v[0] || "false" : v);
      });
      await fetch("/app/settings", { method: "POST", body: formData });
      setToast("Settings saved!");
    } catch (e) {
      setToast("Error saving settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestApi = async () => {
    if (!form.scraperApiKey) return;
    setTestingApi(true);
    setApiTestResult(null);
    try {
      const res = await fetch("/api/test-scraper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: form.scraperApiKey }),
      });
      const data = await res.json();
      setApiTestResult(data.success ? "success" : "error");
    } catch {
      setApiTestResult("error");
    } finally {
      setTestingApi(false);
    }
  };

  const collectionOptions = [
    { label: "None (no default)", value: "" },
    ...collections,
  ];

  return (
    <Frame>
      <Page
        title="Settings"
        subtitle="Configure your Amazon Importer"
        backAction={{ content: "Dashboard", url: "/app" }}
        primaryAction={{
          content: "Save Settings",
          onAction: handleSave,
          loading: saving,
        }}
      >
        <Layout>
          {/* ScraperAPI Section */}
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <BlockStack gap="100">
                  <Text variant="headingMd" as="h2">
                    ScraperAPI Configuration
                  </Text>
                  <Text variant="bodySm" tone="subdued" as="p">
                    ScraperAPI is used to extract product data from Amazon.{" "}
                    <a
                      href="https://www.scraperapi.com/?via=amazon-importer"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Get your free API key here
                    </a>{" "}
                    (5,000 free credits/month).
                  </Text>
                </BlockStack>

                <InlineStack gap="200" blockAlign="end">
                  <Box width="100%">
                    <TextField
                      label="ScraperAPI Key"
                      value={form.scraperApiKey}
                      onChange={update("scraperApiKey")}
                      placeholder="your_scraper_api_key_here"
                      type="password"
                      autoComplete="off"
                    />
                  </Box>
                  <Button
                    onClick={handleTestApi}
                    loading={testingApi}
                    disabled={!form.scraperApiKey}
                  >
                    Test
                  </Button>
                </InlineStack>

                {apiTestResult === "success" && (
                  <Banner tone="success">
                    ✅ API key is valid! You can now import products.
                  </Banner>
                )}
                {apiTestResult === "error" && (
                  <Banner tone="critical">
                    ❌ API key test failed. Please check your key.
                  </Banner>
                )}

                <Text variant="bodySm" tone="subdued" as="p">
                  Each Amazon product import uses 5 API credits (structured
                  endpoint). With 5,000 free credits, you can import 1,000
                  products/month.
                </Text>
              </BlockStack>
            </Card>
          </Layout.Section>

          {/* Pricing Defaults */}
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  Default Pricing
                </Text>

                <InlineStack gap="300" blockAlign="end">
                  <Box minWidth="150px">
                    <TextField
                      label="Default markup"
                      type="number"
                      value={form.defaultMarkup}
                      onChange={update("defaultMarkup")}
                      suffix={form.markupType === "percent" ? "%" : "$"}
                      min="0"
                      helpText="Applied to all new imports"
                    />
                  </Box>
                  <Box minWidth="200px">
                    <Select
                      label="Markup type"
                      options={[
                        { label: "Percentage (e.g. 20%)", value: "percent" },
                        { label: "Fixed amount (e.g. $5)", value: "fixed" },
                      ]}
                      value={form.markupType}
                      onChange={update("markupType")}
                    />
                  </Box>
                </InlineStack>

                {form.defaultMarkup && (
                  <Banner tone="info">
                    Example: Amazon product at $20.00 →{" "}
                    <strong>
                      $
                      {form.markupType === "percent"
                        ? (20 * (1 + parseFloat(form.defaultMarkup) / 100)).toFixed(2)
                        : (20 + parseFloat(form.defaultMarkup)).toFixed(2)}
                    </strong>{" "}
                    in your store
                  </Banner>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>

          {/* Collection & Affiliate */}
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  Import Defaults
                </Text>

                <Select
                  label="Default collection"
                  options={collectionOptions}
                  value={form.defaultCollId}
                  onChange={update("defaultCollId")}
                  helpText="New products will be added to this collection automatically"
                />

                <TextField
                  label="Amazon Affiliate Tag"
                  value={form.affiliateTag}
                  onChange={update("affiliateTag")}
                  placeholder="yourname-20"
                  helpText="Your Amazon Associates tag. Adds your tag to all Buy on Amazon links."
                  autoComplete="off"
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          {/* Sync Settings */}
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  Auto-Sync
                </Text>
                <Text variant="bodySm" tone="subdued" as="p">
                  When enabled, products with auto-sync active will have their
                  prices updated daily based on Amazon's current price.
                </Text>

                <ChoiceList
                  title=""
                  choices={[
                    {
                      label: "Enable global auto-sync scheduler",
                      value: "true",
                      helpText: "Checks for price updates every 24 hours",
                    },
                  ]}
                  selected={form.syncEnabled}
                  onChange={update("syncEnabled")}
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          {/* Save Button */}
          <Layout.Section>
            <InlineStack align="end">
              <Button
                variant="primary"
                onClick={handleSave}
                loading={saving}
                size="large"
              >
                Save Settings
              </Button>
            </InlineStack>
          </Layout.Section>
        </Layout>

        {toast && (
          <Toast content={toast} onDismiss={() => setToast(null)} duration={3000} />
        )}
      </Page>
    </Frame>
  );
}
