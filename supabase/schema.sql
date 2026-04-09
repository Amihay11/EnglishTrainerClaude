-- ═══ English C1 Trainer — Supabase Schema ═══

-- Profiles table (replaces localStorage profiles)
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  avatar text not null default '😊',
  created_at timestamptz default now(),
  unique(user_id, name)
);

alter table profiles enable row level security;
create policy "Users manage own profiles" on profiles
  for all using (auth.uid() = user_id);

-- Progress table (replaces LS.lc, LS.rc, LS.xp, LS.streak, etc.)
create table if not exists progress (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  xp int default 0,
  streak int default 0,
  last_day date,
  daily_date date,
  daily_done boolean default false,
  chat_msgs int default 0,
  writes int default 0,
  revs int default 0,
  fc_done int default 0,
  max_hearts int default 3,
  updated_at timestamptz default now(),
  unique(profile_id)
);

alter table progress enable row level security;
create policy "Users manage own progress" on progress
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Lesson completion (replaces LS.lc object)
create table if not exists lesson_completion (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  lesson_id text not null,
  stars int default 0 check (stars >= 0 and stars <= 3),
  completed_at timestamptz default now(),
  unique(profile_id, lesson_id)
);

alter table lesson_completion enable row level security;
create policy "Users manage own lesson completion" on lesson_completion
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Review completion (replaces LS.rc object)
create table if not exists review_completion (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  unit_id text not null,
  times_completed int default 0,
  unique(profile_id, unit_id)
);

alter table review_completion enable row level security;
create policy "Users manage own review completion" on review_completion
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Vocabulary mastery (replaces LS.mastery object)
create table if not exists vocab_mastery (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  term text not null,
  mastery int default 0 check (mastery >= 0 and mastery <= 10),
  unique(profile_id, term)
);

alter table vocab_mastery enable row level security;
create policy "Users manage own vocab mastery" on vocab_mastery
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Weak words tracking (replaces LS.weakWords)
create table if not exists weak_words (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  term text not null,
  mistake_count int default 1,
  unique(profile_id, term)
);

alter table weak_words enable row level security;
create policy "Users manage own weak words" on weak_words
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Custom vocabulary (replaces LS.custom)
create table if not exists custom_vocab (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  term text not null,
  definition text not null,
  example text,
  created_at timestamptz default now()
);

alter table custom_vocab enable row level security;
create policy "Users manage own custom vocab" on custom_vocab
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Achievements (replaces LS.achs)
create table if not exists achievements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  achievement_id text not null,
  earned_at timestamptz default now(),
  unique(profile_id, achievement_id)
);

alter table achievements enable row level security;
create policy "Users manage own achievements" on achievements
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Chat history (replaces LS.chatHist)
create table if not exists chat_history (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  role text not null check (role in ('user', 'ai')),
  text text not null,
  topic text,
  created_at timestamptz default now()
);

alter table chat_history enable row level security;
create policy "Users manage own chat history" on chat_history
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Exercise settings (replaces LS.exSet)
create table if not exists exercise_settings (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade not null,
  intro boolean default true,
  listen boolean default true,
  mcq boolean default true,
  fill boolean default true,
  dictation boolean default true,
  sentence boolean default true,
  speak boolean default true,
  match boolean default true,
  unique(profile_id)
);

alter table exercise_settings enable row level security;
create policy "Users manage own exercise settings" on exercise_settings
  for all using (
    profile_id in (select id from profiles where user_id = auth.uid())
  );

-- Index for performance
create index if not exists idx_lesson_completion_profile on lesson_completion(profile_id);
create index if not exists idx_vocab_mastery_profile on vocab_mastery(profile_id);
create index if not exists idx_chat_history_profile on chat_history(profile_id, created_at);
create index if not exists idx_weak_words_profile on weak_words(profile_id);
