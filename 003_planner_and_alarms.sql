-- ============================================================================
-- MY LIFE — Personal Planner, Calendar, Timetable, Tasks & Smart Alarm System
-- Migration 003: Planner Tables, Timezone Settings, Notification & Push Tables
-- ============================================================================

-- 1. Extend user_settings with timezone & sound preference
alter table public.user_settings
  add column if not exists timezone text not null default 'Asia/Kolkata',
  add column if not exists alarm_sound_enabled boolean not null default true;

-- 2. Recurring Schedules
create table if not exists public.recurring_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('task', 'timetable', 'event')),
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '',
  category text not null default 'Personal',
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  start_time time not null,
  end_time time not null,
  recurrence_type text not null
    check (recurrence_type in ('daily', 'weekdays', 'weekends', 'weekly', 'selected_days', 'custom')),
  days_of_week int[] not null default '{}',
  interval_days int not null default 1 check (interval_days >= 1 and interval_days <= 365),
  start_date date not null,
  end_date date,
  alarm_enabled boolean not null default false,
  reminder_offsets int[] not null default '{0}',
  custom_reminder_times time[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_recurring_time_order check (end_time > start_time)
);

create index if not exists idx_recurring_schedules_user_active
  on public.recurring_schedules(user_id, is_active, entity_type);

create trigger trg_recurring_schedules_updated_at
  before update on public.recurring_schedules
  for each row execute function public.set_updated_at();

-- 3. Tasks (Integrated across Tasks, Daily Timetable, Calendar & Smart Alarms)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recurring_schedule_id uuid references public.recurring_schedules(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '',
  task_date date not null,
  start_time time,
  end_time time,
  deadline timestamptz,
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  category text not null default 'Personal',
  status text not null default 'pending' check (status in ('pending', 'completed')),
  completed_at timestamptz,
  alarm_enabled boolean not null default false,
  reminder_offsets int[] not null default '{10,0}',
  custom_reminder_times time[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_date_status
  on public.tasks(user_id, task_date, status);
create index if not exists idx_tasks_user_recurring
  on public.tasks(user_id, recurring_schedule_id);

create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- 4. Timetable Entries (Dedicated Daily Timetable Activities)
create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recurring_schedule_id uuid references public.recurring_schedules(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '',
  entry_date date not null,
  start_time time not null,
  end_time time not null,
  category text not null default 'Routine',
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  status text not null default 'pending' check (status in ('pending', 'completed')),
  completed_at timestamptz,
  alarm_enabled boolean not null default false,
  reminder_offsets int[] not null default '{10,0}',
  custom_reminder_times time[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_timetable_time_order check (end_time > start_time)
);

create index if not exists idx_timetable_entries_user_date_time
  on public.timetable_entries(user_id, entry_date, start_time);

create trigger trg_timetable_entries_updated_at
  before update on public.timetable_entries
  for each row execute function public.set_updated_at();

-- 5. Calendar Events
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recurring_schedule_id uuid references public.recurring_schedules(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '',
  event_date date not null,
  start_time time not null,
  end_time time not null,
  category text not null default 'Personal',
  alarm_enabled boolean not null default false,
  reminder_offsets int[] not null default '{15,0}',
  custom_reminder_times time[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_calendar_event_time_order check (end_time > start_time)
);

create index if not exists idx_calendar_events_user_date
  on public.calendar_events(user_id, event_date, start_time);

create trigger trg_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

-- 6. Alarm Settings (Per-user defaults)
create table if not exists public.alarm_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  default_offsets int[] not null default '{10,0}',
  sound_enabled boolean not null default true,
  snooze_minutes int not null default 10 check (snooze_minutes between 1 and 120),
  browser_notifications boolean not null default true,
  push_notifications boolean not null default false,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_alarm_settings_updated_at
  before update on public.alarm_settings
  for each row execute function public.set_updated_at();

-- 7. Notification Subscriptions (Web Push endpoints)
create table if not exists public.notification_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notification_subscriptions_user
  on public.notification_subscriptions(user_id, is_active);

create trigger trg_notification_subscriptions_updated_at
  before update on public.notification_subscriptions
  for each row execute function public.set_updated_at();

-- 8. Notification History (Deduplication + Snooze + Delivery log)
create table if not exists public.notification_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null check (source_type in ('task', 'timetable', 'event', 'reminder', 'bill')),
  source_id uuid not null,
  occurrence_date date not null,
  offset_minutes int not null default 0,
  fire_at timestamptz not null,
  title text not null,
  body text not null default '',
  channel text not null default 'in_app' check (channel in ('in_app', 'browser', 'push')),
  status text not null default 'delivered'
    check (status in ('scheduled', 'delivered', 'snoozed', 'completed', 'dismissed')),
  dedupe_key text not null unique,
  snoozed_until timestamptz,
  delivered_at timestamptz,
  acted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notification_history_user_fire
  on public.notification_history(user_id, fire_at desc);
create index if not exists idx_notification_history_snoozed
  on public.notification_history(user_id, status, snoozed_until);

-- ----------------------------------------------------------------------------
-- Row Level Security Policies
-- ----------------------------------------------------------------------------
alter table public.recurring_schedules enable row level security;
alter table public.tasks enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.calendar_events enable row level security;
alter table public.alarm_settings enable row level security;
alter table public.notification_subscriptions enable row level security;
alter table public.notification_history enable row level security;

drop policy if exists "Users manage own recurring schedules" on public.recurring_schedules;
create policy "Users manage own recurring schedules"
  on public.recurring_schedules for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own tasks" on public.tasks;
create policy "Users manage own tasks"
  on public.tasks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own timetable entries" on public.timetable_entries;
create policy "Users manage own timetable entries"
  on public.timetable_entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own calendar events" on public.calendar_events;
create policy "Users manage own calendar events"
  on public.calendar_events for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own alarm settings" on public.alarm_settings;
create policy "Users manage own alarm settings"
  on public.alarm_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own notification subscriptions" on public.notification_subscriptions;
create policy "Users manage own notification subscriptions"
  on public.notification_subscriptions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own notification history" on public.notification_history;
create policy "Users manage own notification history"
  on public.notification_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
