-- Bigil v4 optional profile fields (name already exists as display_name)
alter table public.settings add column if not exists age integer check (age is null or (age between 10 and 120));
alter table public.settings add column if not exists primary_goal text default '';
alter table public.settings add column if not exists avatar_url text default '';
