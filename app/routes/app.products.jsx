// app/routes/app.products.jsx
import { useState } from "react";
import { useLoaderData, useNavigate } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  DataTable,
  Text,
  Badge,
  Button,
  Thumbnail,
  EmptyState,
  BlockStack,
  InlineStack,
  TextField,
  Filters,
  Pagination,
  ActionList,
  Popover,
  Toast,
  Frame,
  Banner,
  Modal,
} from "@shopify/polaris";
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";

const PAGE_SIZE = 20;

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const url = new URL(request.url);
  const page = parseInt(url.searchParams.get("page") || "1");
  const search = url.searchParams.get("q") || "";

  const where = {
    shop,
    status: "active",
    ...(search ? { title: { contains: search, mode: "insensitive" } } : {}),
  };

  const [products, total] = await Promise.all([
    prisma.importedProduct.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.importedProduct.count({ where }),
  ]);

  return json({ products, total, page, search });
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;
  const body = await request.json();

  if (body.action === "delete") {
    const product = await prisma.importedProduct.findUnique({
      where: { id: body.productId, shop },
    });
    if (product) {
      // Delete from Shopify
      try {
        await admin.graphql(`
          mutation productDelete($input: ProductDeleteInput!) {
            productDelete(input: $input) {
              deletedProductId
              userErrors { field message }
            }
          }
        `, { variables: { input: { id: product.shopifyId } } });
      } catch {}
      // Delete from our DB
      await prisma.importedProduct.update({
        where: { id: body.productId },
        data: { status: "deleted" },
      });
    }
    return json({ success: true });
  }

  if (body.action === "toggle_sync") {
    await prisma.importedProduct.update({
      where: { id: body.productId, shop },
      data: { autoSync: body.value },
    });
    return json({ success: true });
  }

  return json({ success: false });
};

export default function ProductsPage() {
  const { products, total, page, search: initialSearch } = useLoaderData();
  const navigate = useNavigate();
  const [searchValue, setSearchValue] = useState(initialSearch);
  const [toast, setToast] = useState(null);
  const [actionMenuOpen, setActionMenuOpen] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [syncing, setSyncing] = useState(null);

  const handleSearch = (val) => {
    setSearchValue(val);
    navigate(`/app/products?q=${encodeURIComponent(val)}`);
  };

  const handleSync = async (product) => {
    setSyncing(product.id);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      const data = await res.json();
      if (data.success) {
        setToast("Product synced successfully!");
      } else {
        setToast(`Sync failed: ${data.error}`);
      }
    } catch (e) {
      setToast(`Sync failed: ${e.message}`);
    } finally {
      setSyncing(null);
    }
  };

  const handleDelete = async (product) => {
    try {
      await fetch("/app/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", productId: product.id }),
      });
      setToast("Product removed.");
      navigate("/app/products", { replace: true });
    } catch {}
    setDeleteModal(null);
  };

  const rows = products.map((p) => [
    // Product info
    <InlineStack gap="200" blockAlign="center" key={`info-${p.id}`}>
      {p.imageUrl && (
        <Thumbnail source={p.imageUrl} alt={p.title} size="small" />
      )}
      <BlockStack gap="050">
        <Text variant="bodyMd" fontWeight="medium" as="span">
          {p.title.length > 45 ? p.title.slice(0, 45) + "..." : p.title}
        </Text>
        <Text variant="bodySm" tone="subdued" as="span">
          {p.asin}
        </Text>
      </BlockStack>
    </InlineStack>,

    // Amazon price
    <Text key={`ap-${p.id}`} as="span">${p.amazonPrice?.toFixed(2)}</Text>,

    // Shopify price
    <Text key={`sp-${p.id}`} as="span" fontWeight="bold">${p.shopifyPrice?.toFixed(2)}</Text>,

    // Sync status
    <Badge
      key={`sync-${p.id}`}
      tone={p.autoSync ? "success" : "subdued"}
    >
      {p.autoSync ? "Auto" : "Manual"}
    </Badge>,

    // Last synced
    <Text key={`ls-${p.id}`} as="span" tone="subdued" variant="bodySm">
      {p.lastSyncAt
        ? new Date(p.lastSyncAt).toLocaleDateString()
        : "Never"}
    </Text>,

    // Actions
    <InlineStack key={`act-${p.id}`} gap="100">
      <Button
        size="slim"
        onClick={() => handleSync(p)}
        loading={syncing === p.id}
      >
        Sync
      </Button>
      <Button
        size="slim"
        tone="critical"
        variant="plain"
        onClick={() => setDeleteModal(p)}
      >
        Remove
      </Button>
    </InlineStack>,
  ]);

  return (
    <Frame>
      <Page
        title="Imported Products"
        subtitle={`${total} products imported from Amazon`}
        primaryAction={{
          content: "Import More",
          onAction: () => navigate("/app/import"),
        }}
        backAction={{ content: "Dashboard", url: "/app" }}
      >
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Filters
                  queryValue={searchValue}
                  filters={[]}
                  onQueryChange={handleSearch}
                  onQueryClear={() => handleSearch("")}
                  onClearAll={() => handleSearch("")}
                  queryPlaceholder="Search by product title..."
                />

                {products.length === 0 ? (
                  <EmptyState
                    heading={
                      initialSearch
                        ? `No products match "${initialSearch}"`
                        : "No products imported yet"
                    }
                    action={{
                      content: "Import Products",
                      onAction: () => navigate("/app/import"),
                    }}
                    image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                  >
                    <p>Import Amazon products to manage them here.</p>
                  </EmptyState>
                ) : (
                  <>
                    <DataTable
                      columnContentTypes={[
                        "text",
                        "text",
                        "text",
                        "text",
                        "text",
                        "text",
                      ]}
                      headings={[
                        "Product",
                        "Amazon $",
                        "Your $",
                        "Sync",
                        "Last Synced",
                        "Actions",
                      ]}
                      rows={rows}
                      hoverable
                    />
                    <Pagination
                      hasPrevious={page > 1}
                      hasNext={page * PAGE_SIZE < total}
                      onPrevious={() =>
                        navigate(`/app/products?page=${page - 1}`)
                      }
                      onNext={() =>
                        navigate(`/app/products?page=${page + 1}`)
                      }
                      label={`Page ${page} of ${Math.ceil(total / PAGE_SIZE)}`}
                    />
                  </>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        {/* Delete Confirmation Modal */}
        <Modal
          open={!!deleteModal}
          onClose={() => setDeleteModal(null)}
          title="Remove product?"
          primaryAction={{
            content: "Remove",
            destructive: true,
            onAction: () => handleDelete(deleteModal),
          }}
          secondaryActions={[
            { content: "Cancel", onAction: () => setDeleteModal(null) },
          ]}
        >
          <Modal.Section>
            <Text as="p">
              This will remove <strong>{deleteModal?.title}</strong> from your
              Shopify store. This action cannot be undone.
            </Text>
          </Modal.Section>
        </Modal>

        {toast && (
          <Toast
            content={toast}
            onDismiss={() => setToast(null)}
            duration={3000}
          />
        )}
      </Page>
    </Frame>
  );
}
