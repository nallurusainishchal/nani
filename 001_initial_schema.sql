-- ============================================================================
-- MY LIFE — Personal Management Application
-- Migration 001: Core Database Schema, Indexes, Constraints & Triggers
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Reusable trigger function for updated_at timestamps
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone text default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. User Settings
-- ----------------------------------------------------------------------------
create table if not exists public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  currency_code text not null default 'INR',
  currency_symbol text not null default '₹',
  date_format text not null default 'DD-MM-YYYY'
    check (date_format in ('DD-MM-YYYY', 'MM-DD-YYYY', 'YYYY-MM-DD')),
  theme text not null default 'system'
    check (theme in ('light', 'dark', 'system')),
  opening_balance numeric(14, 2) not null default 0,
  in_app_notifications boolean not null default true,
  browser_notifications boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_settings_user_id on public.user_settings(user_id);

create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Folders (Hierarchical Document Organization)
-- ----------------------------------------------------------------------------
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.folders(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  is_default boolean not null default false,
  color text not null default 'indigo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_folders_user_parent
  on public.folders(user_id, parent_id);

create unique index if not exists idx_folders_unique_name_per_parent
  on public.folders(
    user_id,
    coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  );

create trigger trg_folders_updated_at
  before update on public.folders
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Documents
-- ----------------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 255),
  original_name text not null,
  file_type text not null,
  mime_type text not null,
  file_size bigint not null check (file_size >= 0),
  storage_path text not null unique,
  description text not null default '',
  tags text[] not null default '{}',
  is_favourite boolean not null default false,
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_documents_user_deleted_folder
  on public.documents(user_id, is_deleted, folder_id);
create index if not exists idx_documents_user_created
  on public.documents(user_id, created_at desc);
create index if not exists idx_documents_user_favourite
  on public.documents(user_id, is_favourite) where is_deleted = false;

create trigger trg_documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Bills & 6. Bill Payments & 7. Expenses (Clear Transaction Relationships)
-- ----------------------------------------------------------------------------
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 150),
  category text not null,
  amount numeric(14, 2) not null check (amount > 0),
  due_date date not null,
  description text not null default '',
  status text not null default 'unpaid' check (status in ('unpaid', 'paid')),
  is_recurring boolean not null default false,
  recurrence_interval text not null default 'none'
    check (recurrence_interval in ('none', 'monthly', 'quarterly', 'yearly')),
  receipt_path text,
  receipt_name text,
  receipt_mime_type text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bills_user_status_due
  on public.bills(user_id, status, due_date);

create trigger trg_bills_updated_at
  before update on public.bills
  for each row execute function public.set_updated_at();

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 150),
  amount numeric(14, 2) not null check (amount > 0),
  expense_date date not null,
  category text not null,
  payment_method text not null default 'UPI',
  description text not null default '',
  receipt_path text,
  receipt_name text,
  receipt_mime_type text,
  bill_payment_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_expenses_user_date
  on public.expenses(user_id, expense_date desc);
create index if not exists idx_expenses_user_category
  on public.expenses(user_id, category);

create trigger trg_expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

create table if not exists public.bill_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_id uuid not null references public.bills(id) on delete cascade,
  expense_id uuid references public.expenses(id) on delete set null,
  amount numeric(14, 2) not null check (amount > 0),
  paid_date date not null,
  payment_method text not null default 'UPI',
  notes text not null default '',
  receipt_path text,
  receipt_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.expenses
  drop constraint if exists fk_expenses_bill_payment;

alter table public.expenses
  add constraint fk_expenses_bill_payment
  foreign key (bill_payment_id) references public.bill_payments(id) on delete cascade;

create index if not exists idx_bill_payments_user_paid_date
  on public.bill_payments(user_id, paid_date desc);
create index if not exists idx_bill_payments_bill_id
  on public.bill_payments(bill_id);

create trigger trg_bill_payments_updated_at
  before update on public.bill_payments
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Income
-- ----------------------------------------------------------------------------
create table if not exists public.income (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (char_length(trim(source)) between 1 and 150),
  amount numeric(14, 2) not null check (amount > 0),
  income_date date not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_income_user_date
  on public.income(user_id, income_date desc);

create trigger trg_income_updated_at
  before update on public.income
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. Notes
-- ----------------------------------------------------------------------------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  content text not null default '',
  category text not null default 'General',
  is_pinned boolean not null default false,
  is_favourite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notes_user_pinned_updated
  on public.notes(user_id, is_pinned desc, updated_at desc);

create trigger trg_notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. Reminders
-- ----------------------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '',
  remind_date date not null,
  remind_time time not null default '09:00:00',
  category text not null default 'personal'
    check (category in ('bill_payment', 'important_date', 'personal')),
  is_completed boolean not null default false,
  completed_at timestamptz,
  recurrence_interval text not null default 'none'
    check (recurrence_interval in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reminders_user_completed_date
  on public.reminders(user_id, is_completed, remind_date, remind_time);

create trigger trg_reminders_updated_at
  before update on public.reminders
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Bootstrap new users with profile, default settings & 7 default folders
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
begin
  v_full_name := coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1), 'User');

  insert into public.profiles (id, full_name, email)
  values (new.id, v_full_name, coalesce(new.email, ''))
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.folders (user_id, name, is_default, color)
  values
    (new.id, 'Personal Documents', true, 'indigo'),
    (new.id, 'Education Documents', true, 'blue'),
    (new.id, 'Certificates', true, 'amber'),
    (new.id, 'Identity Documents', true, 'emerald'),
    (new.id, 'Financial Documents', true, 'violet'),
    (new.id, 'Bills and Receipts', true, 'rose'),
    (new.id, 'Other Documents', true, 'slate')
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
