-- Bigil PostgreSQL Schema for Supabase
-- Strictly isolated per user via Row-Level Security (auth.uid() = user_id).
-- Money is stored as integer paise (BIGINT). Dates are local YYYY-MM-DD strings.

create extension if not exists "pgcrypto";

-- 1. Settings
create table if not exists public.settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'INR',
  currency_symbol text not null default '₹',
  monthly_budget_paise bigint not null default 0 check (monthly_budget_paise >= 0),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  default_payment_method text not null default 'upi' check (default_payment_method in ('upi', 'cash', 'card', 'bank')),
  onboarding_completed boolean not null default false,
  reminder_enabled boolean not null default false,
  reminder_time text not null default '21:00',
  no_spend_dates text[] not null default '{}',
  display_name text,
  updated_at timestamptz not null default now()
);

-- 2. Categories
create table if not exists public.categories (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  icon text not null default 'tag',
  color text not null default '#C96442',
  kind text not null default 'expense' check (kind in ('expense', 'income', 'both')),
  sort_order integer not null default 0,
  is_default boolean not null default false,
  archived boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists idx_categories_user on public.categories(user_id);

-- 3. Expenses
create table if not exists public.expenses (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  category_id text not null,
  item_name text not null default '',
  note text not null default '',
  payment_method text not null default 'upi' check (payment_method in ('upi', 'cash', 'card', 'bank')),
  need_or_want text not null default 'need' check (need_or_want in ('need', 'want')),
  local_date text not null check (local_date ~ '^\d{4}-\d{2}-\d{2}$'),
  local_time text not null default '12:00',
  occurred_at timestamptz not null default now(),
  recurring_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_expenses_user_date on public.expenses(user_id, local_date desc);
create index if not exists idx_expenses_user_category on public.expenses(user_id, category_id);

-- 4. Income
create table if not exists public.income (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  category_id text not null default 'salary',
  source text not null default '',
  note text not null default '',
  payment_method text not null default 'bank' check (payment_method in ('upi', 'cash', 'card', 'bank')),
  local_date text not null check (local_date ~ '^\d{4}-\d{2}-\d{2}$'),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_income_user_date on public.income(user_id, local_date desc);

-- 5. Budgets (category_id is null or '' for overall monthly budget)
create table if not exists public.budgets (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  category_id text not null default '__overall__',
  limit_paise bigint not null check (limit_paise > 0),
  updated_at timestamptz not null default now(),
  unique (user_id, month, category_id)
);
create index if not exists idx_budgets_user_month on public.budgets(user_id, month);

-- 6. Recurring money items (confirmed before recording)
create table if not exists public.recurring (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'expense' check (kind in ('expense', 'income')),
  amount_paise bigint not null check (amount_paise > 0),
  category_id text not null,
  title text not null,
  note text not null default '',
  payment_method text not null default 'upi' check (payment_method in ('upi', 'cash', 'card', 'bank')),
  need_or_want text not null default 'need' check (need_or_want in ('need', 'want')),
  frequency text not null default 'monthly' check (frequency in ('weekly', 'monthly', 'yearly')),
  day_of_month integer check (day_of_month is null or (day_of_month between 1 and 31)),
  day_of_week integer check (day_of_week is null or (day_of_week between 0 and 6)),
  start_date text not null check (start_date ~ '^\d{4}-\d{2}-\d{2}$'),
  last_confirmed_date text,
  last_skipped_date text,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index if not exists idx_recurring_user on public.recurring(user_id);

-- 7. To-dos
create table if not exists public.todos (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  notes text not null default '',
  due_date text not null check (due_date ~ '^\d{4}-\d{2}-\d{2}$'),
  due_time text,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  category_id text,
  repeat_rule jsonb not null default '{"type":"none"}'::jsonb,
  sort_order integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_todos_user_date on public.todos(user_id, due_date);

-- 8. To-do completions (one row per task occurrence date)
create table if not exists public.todo_completions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  todo_id text not null,
  local_date text not null check (local_date ~ '^\d{4}-\d{2}-\d{2}$'),
  completed boolean not null default true,
  completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, todo_id, local_date)
);
create index if not exists idx_todo_completions_user_date on public.todo_completions(user_id, local_date);

-- 9. Achievements (seen state synced; eligibility derived from history)
create table if not exists public.achievements (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  badge_key text not null,
  unlocked_at timestamptz not null default now(),
  seen boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, badge_key)
);
create index if not exists idx_achievements_user on public.achievements(user_id);

-- Row-Level Security on ALL tables
alter table public.settings enable row level security;
alter table public.categories enable row level security;
alter table public.expenses enable row level security;
alter table public.income enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring enable row level security;
alter table public.todos enable row level security;
alter table public.todo_completions enable row level security;
alter table public.achievements enable row level security;

-- Owner-only policies
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'settings', 'categories', 'expenses', 'income',
    'budgets', 'recurring', 'todos', 'todo_completions', 'achievements'
  ] loop
    execute format('drop policy if exists "owner_select_%I" on public.%I', tbl, tbl);
    execute format('drop policy if exists "owner_insert_%I" on public.%I', tbl, tbl);
    execute format('drop policy if exists "owner_update_%I" on public.%I', tbl, tbl);
    execute format('drop policy if exists "owner_delete_%I" on public.%I', tbl, tbl);

    execute format(
      'create policy "owner_select_%I" on public.%I for select using (auth.uid() = user_id)',
      tbl, tbl
    );
    execute format(
      'create policy "owner_insert_%I" on public.%I for insert with check (auth.uid() = user_id)',
      tbl, tbl
    );
    execute format(
      'create policy "owner_update_%I" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl, tbl
    );
    execute format(
      'create policy "owner_delete_%I" on public.%I for delete using (auth.uid() = user_id)',
      tbl, tbl
    );
  end loop;
end $$;

-- One-click deletion of all user data across all 9 tables
create or replace function public.delete_my_account_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;
  delete from public.todo_completions where user_id = uid;
  delete from public.todos where user_id = uid;
  delete from public.achievements where user_id = uid;
  delete from public.recurring where user_id = uid;
  delete from public.budgets where user_id = uid;
  delete from public.expenses where user_id = uid;
  delete from public.income where user_id = uid;
  delete from public.categories where user_id = uid;
  delete from public.settings where user_id = uid;
end;
$$;

revoke all on function public.delete_my_account_data() from public;
grant execute on function public.delete_my_account_data() to authenticated;
