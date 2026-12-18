-- CreateEnum
CREATE TYPE "CircleStatus" AS ENUM ('FORMING', 'ACTIVE', 'COMPLETED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "wallet_address" TEXT NOT NULL,
    "display_name" TEXT,
    "avatar_path" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "circles" (
    "address" TEXT NOT NULL,
    "factory_address" TEXT NOT NULL,
    "initiator_address" TEXT NOT NULL,
    "token_address" TEXT NOT NULL,
    "contribution_amount" DECIMAL(39,0) NOT NULL,
    "cycle_duration" INTEGER NOT NULL,
    "max_members" INTEGER NOT NULL,
    "status" "CircleStatus" NOT NULL DEFAULT 'FORMING',
    "current_cycle" INTEGER NOT NULL DEFAULT 0,
    "member_count" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_ledger" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "circles_pkey" PRIMARY KEY ("address")
);

-- CreateTable
CREATE TABLE "members" (
    "id" UUID NOT NULL,
    "circle_address" TEXT NOT NULL,
    "wallet_address" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "stake" DECIMAL(39,0) NOT NULL,
    "paid_out" BOOLEAN NOT NULL DEFAULT false,
    "missed_count" INTEGER NOT NULL DEFAULT 0,
    "joined_at" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycles" (
    "id" UUID NOT NULL,
    "circle_address" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "recipient_address" TEXT NOT NULL,
    "deadline" TIMESTAMP(3) NOT NULL,
    "contributions" INTEGER NOT NULL DEFAULT 0,
    "settled" BOOLEAN NOT NULL DEFAULT false,
    "payout" DECIMAL(39,0) NOT NULL DEFAULT 0,
    "settled_at" TIMESTAMP(3),

    CONSTRAINT "cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contributions" (
    "id" UUID NOT NULL,
    "circle_address" TEXT NOT NULL,
    "cycle_number" INTEGER NOT NULL,
    "wallet_address" TEXT NOT NULL,
    "amount" DECIMAL(39,0) NOT NULL,
    "tx_hash" TEXT NOT NULL,
    "ledger" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chain_events" (
    "id" UUID NOT NULL,
    "contract_address" TEXT NOT NULL,
    "circle_address" TEXT,
    "name" TEXT NOT NULL,
    "ledger" INTEGER NOT NULL,
    "ledger_closed_at" TIMESTAMP(3) NOT NULL,
    "tx_hash" TEXT NOT NULL,
    "event_index" INTEGER NOT NULL,
    "topics" JSONB NOT NULL,
    "data" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chain_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "indexer_cursors" (
    "stream" TEXT NOT NULL,
    "cursor" TEXT,
    "last_ledger" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "indexer_cursors_pkey" PRIMARY KEY ("stream")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_wallet_address_key" ON "users"("wallet_address");

-- CreateIndex
CREATE INDEX "circles_initiator_address_idx" ON "circles"("initiator_address");

-- CreateIndex
CREATE INDEX "circles_status_idx" ON "circles"("status");

-- CreateIndex
CREATE INDEX "circles_created_at_idx" ON "circles"("created_at");

-- CreateIndex
CREATE INDEX "members_wallet_address_idx" ON "members"("wallet_address");

-- CreateIndex
CREATE UNIQUE INDEX "members_circle_address_wallet_address_key" ON "members"("circle_address", "wallet_address");

-- CreateIndex
CREATE UNIQUE INDEX "cycles_circle_address_number_key" ON "cycles"("circle_address", "number");

-- CreateIndex
CREATE INDEX "contributions_wallet_address_idx" ON "contributions"("wallet_address");

-- CreateIndex
CREATE UNIQUE INDEX "contributions_circle_address_cycle_number_wallet_address_key" ON "contributions"("circle_address", "cycle_number", "wallet_address");

-- CreateIndex
CREATE INDEX "chain_events_circle_address_ledger_idx" ON "chain_events"("circle_address", "ledger");

-- CreateIndex
CREATE INDEX "chain_events_name_idx" ON "chain_events"("name");

-- CreateIndex
CREATE UNIQUE INDEX "chain_events_contract_address_ledger_tx_hash_event_index_key" ON "chain_events"("contract_address", "ledger", "tx_hash", "event_index");

-- AddForeignKey
ALTER TABLE "circles" ADD CONSTRAINT "circles_initiator_address_fkey" FOREIGN KEY ("initiator_address") REFERENCES "users"("wallet_address") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "members" ADD CONSTRAINT "members_circle_address_fkey" FOREIGN KEY ("circle_address") REFERENCES "circles"("address") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "members" ADD CONSTRAINT "members_wallet_address_fkey" FOREIGN KEY ("wallet_address") REFERENCES "users"("wallet_address") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_circle_address_fkey" FOREIGN KEY ("circle_address") REFERENCES "circles"("address") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_circle_address_fkey" FOREIGN KEY ("circle_address") REFERENCES "circles"("address") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_circle_address_cycle_number_fkey" FOREIGN KEY ("circle_address", "cycle_number") REFERENCES "cycles"("circle_address", "number") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chain_events" ADD CONSTRAINT "chain_events_circle_address_fkey" FOREIGN KEY ("circle_address") REFERENCES "circles"("address") ON DELETE CASCADE ON UPDATE CASCADE;
