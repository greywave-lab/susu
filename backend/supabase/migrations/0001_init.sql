-- Susu indexer schema.
-- The contract is the source of truth; this schema mirrors on-chain state
-- for fast reads and realtime push to the frontend. Only the indexer
-- service (using the service-role key) writes to these tables — the
-- frontend reads via the anon/public key, RLS-protected to SELECT only.

create table if not exists groups (
  id bigserial primary key,
  contract_group_id bigint not null unique,
  creator text not null,
  contribution_amount numeric not null,
  contribution_asset text not null,
  cycle_length_secs bigint not null,
  max_members integer not null,
  current_cycle integer not null default 0,
  status text not null default 'forming' check (status in ('forming', 'active', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists members (
  id bigserial primary key,
  contract_group_id bigint not null references groups (contract_group_id) on delete cascade,
  wallet_address text not null,
  joined_at timestamptz not null default now(),
  stake_locked numeric not null default 0,
  has_been_paid boolean not null default false,
  penalty_count integer not null default 0,
  payout_position integer,
  unique (contract_group_id, wallet_address)
);

create table if not exists cycles (
  id bigserial primary key,
  contract_group_id bigint not null references groups (contract_group_id) on delete cascade,
  cycle_number integer not null,
  recipient text not null,
  deadline timestamptz not null,
  payout_released boolean not null default false,
  payout_amount numeric,
  released_at timestamptz,
  unique (contract_group_id, cycle_number)
);

create table if not exists contributions (
  id bigserial primary key,
  contract_group_id bigint not null references groups (contract_group_id) on delete cascade,
  cycle_number integer not null,
  wallet_address text not null,
  tx_hash text,
  confirmed_at timestamptz not null default now(),
  unique (contract_group_id, cycle_number, wallet_address)
);

create table if not exists activity_feed (
  id bigserial primary key,
  contract_group_id bigint not null references groups (contract_group_id) on delete cascade,
  event_type text not null,
  wallet_address text,
  message text not null,
  tx_hash text,
  ledger bigint,
  created_at timestamptz not null default now()
);

-- The indexer de-dupes on (contract_group_id, event_type, tx_hash, wallet_address)
-- via INDEXER_STATE below, not a unique constraint here, since the same
-- event type can legitimately repeat per group (one "contrib" row per
-- member per cycle, for instance).

-- Tracks the last ledger the indexer has fully processed, so polling can
-- resume from there instead of rescanning from genesis each run.
create table if not exists indexer_state (
  id smallint primary key default 1,
  last_ledger bigint not null default 0,
  updated_at timestamptz not null default now(),
  constraint single_row check (id = 1)
);

insert into indexer_state (id, last_ledger)
values (1, 0)
on conflict (id) do nothing;

alter table groups enable row level security;
alter table members enable row level security;
alter table cycles enable row level security;
alter table contributions enable row level security;
alter table activity_feed enable row level security;
alter table indexer_state enable row level security;

-- Chain data is public; allow anonymous/public read access. All writes go
-- through the indexer's service-role key, which bypasses RLS.
create policy "public read groups" on groups for select using (true);
create policy "public read members" on members for select using (true);
create policy "public read cycles" on cycles for select using (true);
create policy "public read contributions" on contributions for select using (true);
create policy "public read activity_feed" on activity_feed for select using (true);
