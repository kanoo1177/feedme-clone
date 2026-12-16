-- Saved articles: snapshots of conversion results, owner-only access.

create table public.saved_articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text not null check (url ~* '^https?://'),
  title text not null,
  author text not null default '',
  markdown text not null,
  saved_at timestamptz not null default now(),
  -- One article per URL for each user. This index also covers lookups by user_id.
  unique (user_id, url)
);

alter table public.saved_articles enable row level security;

-- Data API access: the owner and the saved time always come from the database.
revoke all on table public.saved_articles from anon, authenticated;
grant select, delete on table public.saved_articles to authenticated;
grant insert (url, title, author, markdown) on table public.saved_articles to authenticated;
grant update (title, author, markdown) on table public.saved_articles to authenticated;

create policy "Users can read their own saved articles"
  on public.saved_articles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can save their own articles"
  on public.saved_articles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own saved articles"
  on public.saved_articles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own saved articles"
  on public.saved_articles for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Saving the same URL again replaces the snapshot, so the saved time moves forward.
create function public.set_saved_article_saved_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.saved_at = now();
  return new;
end;
$$;

create trigger saved_articles_set_saved_at
  before update on public.saved_articles
  for each row execute function public.set_saved_article_saved_at();
