-- Safe to run on every deploy.
create table if not exists homes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  token text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes(id) on delete cascade,
  name text not null,
  position integer not null,
  unique (home_id, id),
  unique (home_id, position)
);
create unique index if not exists members_home_name on members (home_id, lower(name));

create table if not exists expenses (
  id uuid primary key,
  home_id uuid not null references homes(id) on delete cascade,
  title text not null,
  amount_cents integer not null check (amount_cents > 0),
  date date not null,
  category text not null,
  payer_id uuid not null,
  added_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (home_id, payer_id) references members (home_id, id),
  foreign key (home_id, added_by) references members (home_id, id)
);
create index if not exists expenses_home on expenses (home_id);

create table if not exists expense_shares (
  expense_id uuid not null references expenses(id) on delete cascade,
  member_id uuid not null references members(id),
  share_cents integer not null check (share_cents >= 0),
  primary key (expense_id, member_id)
);

create table if not exists payments (
  id uuid primary key,
  home_id uuid not null references homes(id) on delete cascade,
  from_member uuid not null,
  to_member uuid not null,
  amount_cents integer not null check (amount_cents > 0),
  date date not null,
  created_at timestamptz not null default now(),
  check (from_member <> to_member),
  foreign key (home_id, from_member) references members (home_id, id),
  foreign key (home_id, to_member) references members (home_id, id)
);
create index if not exists payments_home on payments (home_id);

-- Daily counters for AI requests and new homes.
create table if not exists daily_usage (
  key text not null,
  day date not null,
  count integer not null,
  primary key (key, day)
);
