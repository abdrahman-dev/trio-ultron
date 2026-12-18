-- CreateTable
CREATE TABLE "rating_changes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "cf_contest_id" INTEGER NOT NULL,
    "contest_name" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "old_rating" INTEGER NOT NULL,
    "new_rating" INTEGER NOT NULL,
    "rating_update_time" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "rating_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rating_changes_user_id_rating_update_time_idx" ON "rating_changes"("user_id", "rating_update_time");

-- CreateIndex
CREATE UNIQUE INDEX "rating_changes_user_id_cf_contest_id_key" ON "rating_changes"("user_id", "cf_contest_id");

-- AddForeignKey
ALTER TABLE "rating_changes" ADD CONSTRAINT "rating_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
