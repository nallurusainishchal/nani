-- ============================================================================
-- MY LIFE — Personal Management Application
-- Migration 002: Row Level Security (RLS) & Private Storage Bucket Policies
-- ============================================================================

-- Enable RLS on every application table
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.folders enable row level security;
alter table public.documents enable row level security;
alter table public.expenses enable row level security;
alter table public.income enable row level security;
alter table public.bills enable row level security;
alter table public.bill_payments enable row level security;
alter table public.notes enable row level security;
alter table public.reminders enable row level security;

-- ----------------------------------------------------------------------------
-- Profiles Policies (id = auth.uid())
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- User Settings Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own settings" on public.user_settings;
create policy "Users can manage own settings"
  on public.user_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Folders Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own folders" on public.folders;
create policy "Users can manage own folders"
  on public.folders for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Documents Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own documents" on public.documents;
create policy "Users can manage own documents"
  on public.documents for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Expenses Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own expenses" on public.expenses;
create policy "Users can manage own expenses"
  on public.expenses for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Income Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own income" on public.income;
create policy "Users can manage own income"
  on public.income for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Bills Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own bills" on public.bills;
create policy "Users can manage own bills"
  on public.bills for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Bill Payments Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own bill payments" on public.bill_payments;
create policy "Users can manage own bill payments"
  on public.bill_payments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Notes Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own notes" on public.notes;
create policy "Users can manage own notes"
  on public.notes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Reminders Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own reminders" on public.reminders;
create policy "Users can manage own reminders"
  on public.reminders for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Private Storage Bucket: mylife-private
-- All user files are stored under "<auth.uid()>/..."
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('mylife-private', 'mylife-private', false, 52428800)
on conflict (id) do update
  set public = false,
      file_size_limit = 52428800;

drop policy if exists "Users can read own private files" on storage.objects;
create policy "Users can read own private files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'mylife-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can upload own private files" on storage.objects;
create policy "Users can upload own private files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'mylife-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update own private files" on storage.objects;
create policy "Users can update own private files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'mylife-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'mylife-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own private files" on storage.objects;
create policy "Users can delete own private files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'mylife-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
