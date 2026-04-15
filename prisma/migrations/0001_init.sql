-- prisma/migrations/0001_init.sql
-- Run via: npx prisma migrate dev --name init

-- Sessions (Shopify OAuth)
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false
);

-- Imported Products
CREATE TABLE "ImportedProduct" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "shopifyId" TEXT NOT NULL UNIQUE,
    "asin" TEXT NOT NULL,
    "amazonUrl" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amazonPrice" DOUBLE PRECISION NOT NULL,
    "shopifyPrice" DOUBLE PRECISION NOT NULL,
    "imageUrl" TEXT,
    "brand" TEXT,
    "rating" DOUBLE PRECISION,
    "totalReviews" INTEGER,
    "variantCount" INTEGER NOT NULL DEFAULT 1,
    "affiliateTag" TEXT,
    "autoSync" BOOLEAN NOT NULL DEFAULT false,
    "syncFrequency" TEXT NOT NULL DEFAULT 'daily',
    "lastSyncAt" TIMESTAMP(3),
    "nextSyncAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'active',
    "syncStatus" TEXT NOT NULL DEFAULT 'ok',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE INDEX "ImportedProduct_shop_idx" ON "ImportedProduct"("shop");
CREATE INDEX "ImportedProduct_shop_autoSync_idx" ON "ImportedProduct"("shop", "autoSync");
CREATE INDEX "ImportedProduct_nextSyncAt_idx" ON "ImportedProduct"("nextSyncAt");

-- Import Jobs
CREATE TABLE "ImportJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "urls" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'pending',
    "total" INTEGER NOT NULL DEFAULT 0,
    "completed" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "errors" JSONB DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE INDEX "ImportJob_shop_idx" ON "ImportJob"("shop");
CREATE INDEX "ImportJob_status_idx" ON "ImportJob"("status");

-- Settings
CREATE TABLE "Settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL UNIQUE,
    "scraperApiKey" TEXT,
    "defaultMarkup" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "markupType" TEXT NOT NULL DEFAULT 'percent',
    "defaultCollId" TEXT,
    "defaultCollName" TEXT,
    "affiliateTag" TEXT,
    "syncEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
