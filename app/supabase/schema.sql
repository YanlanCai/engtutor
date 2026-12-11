-- EngTutor 資料庫結構（Supabase / Postgres）
-- 在 Supabase Dashboard → SQL Editor 貼上整份執行一次即可。
-- 多人隔離：每張表都啟用 Row Level Security，只允許存取 user_id = 自己 的資料。

create extension if not exists pgcrypto;

-- ── 個人設定 ────────────────────────────────────────────
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  settings     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

-- ── 閱讀文章 ────────────────────────────────────────────
create table if not exists public.articles (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null,
  url          text not null default '',
  category     text not null default 'tech',
  content      text not null,
  created_at   timestamptz not null default now(),
  last_read_at timestamptz
);
create index if not exists articles_user_idx on public.articles (user_id, created_at desc);

-- ── 單字本（含 FSRS 排程狀態）──────────────────────────
create table if not exists public.words (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  word           text not null,
  phonetic       text not null default '',
  audio          text not null default '',
  senses         jsonb not null default '[]'::jsonb,
  zh             text not null default '',
  note           text not null default '',
  context        text not null default '',
  source         text not null default '',
  article_id     uuid references public.articles(id) on delete set null,
  tags           text[] not null default '{}',
  srs            jsonb not null,
  due            timestamptz not null default now(),
  state          smallint not null default 0,
  introduced_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, word)
);
create index if not exists words_user_due_idx on public.words (user_id, due);

-- ── 複習紀錄 ────────────────────────────────────────────
create table if not exists public.review_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  word_id        uuid not null references public.words(id) on delete cascade,
  rating         smallint not null,
  state          smallint not null,
  scheduled_days real not null default 0,
  review_at      timestamptz not null default now()
);
create index if not exists review_logs_user_idx on public.review_logs (user_id, review_at desc);

-- ── Row Level Security：資料隔離 ───────────────────────
alter table public.profiles    enable row level security;
alter table public.articles    enable row level security;
alter table public.words       enable row level security;
alter table public.review_logs enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "own articles" on public.articles;
create policy "own articles" on public.articles
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own words" on public.words;
create policy "own words" on public.words
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own review logs" on public.review_logs;
create policy "own review logs" on public.review_logs
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── 新使用者註冊時自動建立 profile ─────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── updated_at 自動更新 ────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists words_touch on public.words;
create trigger words_touch
  before update on public.words
  for each row execute function public.touch_updated_at();
