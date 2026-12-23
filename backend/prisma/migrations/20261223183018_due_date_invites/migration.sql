-- AlterTable
ALTER TABLE "circles" ADD COLUMN     "first_due" TIMESTAMP(3),
ADD COLUMN     "invite_only" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "circle_invites" (
    "id" UUID NOT NULL,
    "circle_address" TEXT NOT NULL,
    "wallet_address" TEXT NOT NULL,
    "invited_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "circle_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "circle_invites_wallet_address_idx" ON "circle_invites"("wallet_address");

-- CreateIndex
CREATE UNIQUE INDEX "circle_invites_circle_address_wallet_address_key" ON "circle_invites"("circle_address", "wallet_address");

-- AddForeignKey
ALTER TABLE "circle_invites" ADD CONSTRAINT "circle_invites_circle_address_fkey" FOREIGN KEY ("circle_address") REFERENCES "circles"("address") ON DELETE CASCADE ON UPDATE CASCADE;
