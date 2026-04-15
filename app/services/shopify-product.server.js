// app/services/shopify-product.server.js
// Creates/updates Shopify products from Amazon data using GraphQL Admin API

/**
 * Calculate final Shopify price based on Amazon price + markup settings
 */
export function calculatePrice(amazonPrice, settings) {
  if (!amazonPrice || amazonPrice <= 0) return 0;
  
  if (settings.markupType === "fixed") {
    return parseFloat((amazonPrice + settings.defaultMarkup).toFixed(2));
  }
  // Percentage markup
  const markup = settings.defaultMarkup / 100;
  return parseFloat((amazonPrice * (1 + markup)).toFixed(2));
}

/**
 * Create a Shopify product from Amazon product data
 */
export async function createShopifyProduct(graphql, amazonProduct, settings) {
  const shopifyPrice = calculatePrice(amazonProduct.price, settings);
  
  // Build media array from image URLs
  const media = amazonProduct.images.map((url) => ({
    originalSource: url,
    alt: amazonProduct.title,
    mediaContentType: "IMAGE",
  }));
  
  // Build variants
  const variants = amazonProduct.variants
    ? amazonProduct.variants.map((v) => ({
        optionValues: [{ optionName: "Variant", name: v.title }],
        price: String(calculatePrice(v.price, settings)),
        inventoryItem: {
          tracked: false,
        },
        inventoryQuantities: [
          {
            availableQuantity: v.available ? 99 : 0,
            locationId: null, // Will use default location
          },
        ],
      }))
    : [
        {
          price: String(shopifyPrice),
          inventoryItem: { tracked: false },
        },
      ];

  // Build product options for variants
  const options =
    amazonProduct.variants
      ? [
          {
            name: "Variant",
            values: amazonProduct.variants.map((v) => ({ name: v.title })),
          },
        ]
      : [];

  // Metafields for storing ASIN and Amazon URL
  const metafields = [
    {
      namespace: "amazon_importer",
      key: "asin",
      value: amazonProduct.asin,
      type: "single_line_text_field",
    },
    {
      namespace: "amazon_importer",
      key: "amazon_url",
      value: amazonProduct.originalUrl,
      type: "url",
    },
  ];

  if (settings.affiliateTag) {
    const affiliateUrl = buildAffiliateUrl(
      amazonProduct.originalUrl,
      settings.affiliateTag
    );
    metafields.push({
      namespace: "amazon_importer",
      key: "affiliate_url",
      value: affiliateUrl,
      type: "url",
    });
  }

  const productInput = {
    title: amazonProduct.title,
    descriptionHtml: amazonProduct.description,
    vendor: amazonProduct.brand || "Amazon",
    productType: amazonProduct.category || "",
    status: "DRAFT", // Start as draft, merchant publishes manually
    ...(options.length > 0 ? { productOptions: options } : {}),
    metafields,
  };

  // Create product
  const CREATE_PRODUCT = `#graphql
    mutation productCreate($input: ProductInput!, $media: [CreateMediaInput!]) {
      productCreate(input: $input, media: $media) {
        product {
          id
          title
          status
          variants(first: 10) {
            edges {
              node {
                id
                price
                title
              }
            }
          }
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const response = await graphql(CREATE_PRODUCT, {
    variables: {
      input: productInput,
      media: media.slice(0, 10),
    },
  });

  const { productCreate } = await response.json();

  if (productCreate.userErrors && productCreate.userErrors.length > 0) {
    const errors = productCreate.userErrors.map((e) => e.message).join(", ");
    throw new Error(`Shopify product creation failed: ${errors}`);
  }

  const product = productCreate.product;

  // Add to collection if specified
  if (settings.defaultCollId && product.id) {
    await addProductToCollection(graphql, product.id, settings.defaultCollId);
  }

  return {
    shopifyId: product.id,
    shopifyPrice,
    variants: product.variants?.edges?.map((e) => e.node) || [],
  };
}

/**
 * Update an existing Shopify product (for sync)
 */
export async function updateShopifyProduct(graphql, shopifyId, amazonProduct, settings) {
  const newPrice = calculatePrice(amazonProduct.price, settings);
  
  const UPDATE_PRODUCT = `#graphql
    mutation productUpdate($input: ProductInput!) {
      productUpdate(input: $input) {
        product {
          id
          title
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const response = await graphql(UPDATE_PRODUCT, {
    variables: {
      input: {
        id: shopifyId,
        title: amazonProduct.title,
        descriptionHtml: amazonProduct.description,
      },
    },
  });

  const { productUpdate } = await response.json();

  if (productUpdate.userErrors?.length > 0) {
    throw new Error(
      productUpdate.userErrors.map((e) => e.message).join(", ")
    );
  }

  // Update variant prices separately
  const GET_VARIANTS = `#graphql
    query getVariants($id: ID!) {
      product(id: $id) {
        variants(first: 10) {
          edges { node { id } }
        }
      }
    }
  `;
  
  const varRes = await graphql(GET_VARIANTS, { variables: { id: shopifyId } });
  const varData = await varRes.json();
  const variantIds = varData.data?.product?.variants?.edges?.map((e) => e.node.id) || [];
  
  if (variantIds.length > 0) {
    const UPDATE_VARIANTS = `#graphql
      mutation productVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          userErrors { field message }
        }
      }
    `;
    await graphql(UPDATE_VARIANTS, {
      variables: {
        productId: shopifyId,
        variants: variantIds.map((id) => ({ id, price: String(newPrice) })),
      },
    });
  }
  
  return { shopifyPrice: newPrice };
}

/**
 * Add product to a collection
 */
async function addProductToCollection(graphql, productId, collectionId) {
  const ADD_TO_COLLECTION = `#graphql
    mutation collectionAddProducts($id: ID!, $productIds: [ID!]!) {
      collectionAddProducts(id: $id, productIds: $productIds) {
        userErrors { field message }
      }
    }
  `;

  await graphql(ADD_TO_COLLECTION, {
    variables: {
      id: collectionId,
      productIds: [productId],
    },
  });
}

/**
 * Delete a Shopify product
 */
export async function deleteShopifyProduct(graphql, shopifyId) {
  const DELETE_PRODUCT = `#graphql
    mutation productDelete($input: ProductDeleteInput!) {
      productDelete(input: $input) {
        deletedProductId
        userErrors { field message }
      }
    }
  `;

  await graphql(DELETE_PRODUCT, {
    variables: { input: { id: shopifyId } },
  });
}

/**
 * Build Amazon affiliate URL with associate tag
 */
function buildAffiliateUrl(url, affiliateTag) {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("tag", affiliateTag);
    return parsed.toString();
  } catch {
    return `${url}?tag=${affiliateTag}`;
  }
}

/**
 * Fetch all Shopify collections for the settings dropdown
 */
export async function getCollections(graphql) {
  const GET_COLLECTIONS = `#graphql
    query getCollections {
      collections(first: 50) {
        edges {
          node {
            id
            title
            productsCount { count }
          }
        }
      }
    }
  `;

  const res = await graphql(GET_COLLECTIONS);
  const data = await res.json();
  return data.data?.collections?.edges?.map((e) => e.node) || [];
}
