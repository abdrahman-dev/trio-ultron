-- CreateTable
CREATE TABLE "catalogue_imports" (
    "id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "finished_at" TIMESTAMPTZ(3),
    "problem_count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "catalogue_imports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "catalogue_imports_started_at_idx" ON "catalogue_imports"("started_at");
