-- CreateTable
CREATE TABLE "jardins" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(40) NOT NULL,
    "nom" VARCHAR(120) NOT NULL,
    "code_postal" CHAR(5) NOT NULL,
    "ville" VARCHAR(120) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "cree_le" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jardins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "jardins_slug_key" ON "jardins"("slug");
