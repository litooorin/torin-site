-- Discussion area. Run in Supabase SQL editor as the project owner.
begin;
create table if not exists public.forum_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(display_name) between 1 and 80),
  role text not null default 'member' check (role in ('owner','admin','member')),
  banned boolean not null default false
);
create table if not exists public.forum_posts (
  id bigint generated always as identity primary key,
  author_id uuid not null references public.forum_profiles(id),
  title text not null check (length(trim(title)) between 1 and 120),
  content text not null check (length(trim(content)) between 1 and 10000),
  pinned boolean not null default false, locked boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.forum_replies (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.forum_posts(id) on delete cascade,
  author_id uuid not null references public.forum_profiles(id),
  reply_to_id bigint references public.forum_replies(id) on delete set null,
  mention_owner boolean not null default false,
  content text not null check (length(trim(content)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create table if not exists public.forum_likes (
  post_id bigint not null references public.forum_posts(id) on delete cascade,
  user_id uuid not null references public.forum_profiles(id), primary key(post_id,user_id)
);
alter table public.forum_profiles enable row level security;
alter table public.forum_posts enable row level security;
alter table public.forum_replies enable row level security;
alter table public.forum_likes enable row level security;
create policy profiles_read on public.forum_profiles for select using (true);
create policy posts_read on public.forum_posts for select using (true);
create policy replies_read on public.forum_replies for select using (true);
create policy likes_read on public.forum_likes for select using (true);
insert into public.forum_profiles(id,display_name,role) select id,split_part(email,'@',1),'owner' from auth.users where lower(email)='owner@example.com' and email_confirmed_at is not null on conflict(id) do update set role='owner', banned=false;
create or replace function public.forum_init() returns void language plpgsql security definer set search_path = '' as $$
declare u auth.users%rowtype;
begin
  select * into u from auth.users where id=auth.uid();
  if u.id is null or u.email_confirmed_at is null then raise exception '请先登录并验证邮箱'; end if;
  insert into public.forum_profiles(id,display_name,role) values(u.id,split_part(u.email,'@',1),'member') on conflict(id) do nothing;
end $$;
create or replace function public.forum_action(action text, target_id bigint default null, body text default null, title_text text default null, reply_target bigint default null, target_user uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare me public.forum_profiles%rowtype; other public.forum_profiles%rowtype; post public.forum_posts%rowtype; reply public.forum_replies%rowtype;
begin
  select * into me from public.forum_profiles where id=auth.uid();
  if me.id is null or me.banned then raise exception '请登录，且账号不能处于封禁状态'; end if;
  if action='create_post' then
    insert into public.forum_posts(author_id,title,content) values(me.id,title_text,body);
  elsif action='reply' then
    select * into post from public.forum_posts where id=target_id;
    if post.id is null or post.locked then raise exception '帖子不存在或已关闭回复'; end if;
    if reply_target is not null and not exists(select 1 from public.forum_replies where id=reply_target and post_id=post.id) then raise exception '回复对象不存在'; end if;
    insert into public.forum_replies(post_id,author_id,content,reply_to_id,mention_owner) values(post.id,me.id,body,reply_target,coalesce(title_text='owner',false));
  elsif action='like' then
    if exists(select 1 from public.forum_likes where post_id=target_id and user_id=me.id) then delete from public.forum_likes where post_id=target_id and user_id=me.id; else insert into public.forum_likes values(target_id,me.id); end if;
  elsif action in ('delete_post','pin','lock','edit_post') then
    select * into post from public.forum_posts where id=target_id;
    select * into other from public.forum_profiles where id=post.author_id;
    if post.id is null then raise exception '帖子不存在'; end if;
    if action='edit_post' then
      if post.author_id<>me.id then raise exception '只能编辑自己的帖子'; end if;
      update public.forum_posts set title=title_text,content=body,updated_at=now() where id=post.id;
    else
      if not (me.id=post.author_id and action='delete_post') and not (me.role='owner' or (me.role='admin' and other.role='member')) then raise exception '权限不足'; end if;
      if action='delete_post' then delete from public.forum_posts where id=post.id;
      elsif action='pin' then update public.forum_posts set pinned=not pinned where id=post.id;
      else update public.forum_posts set locked=not locked where id=post.id; end if;
    end if;
  elsif action='delete_reply' then
    select * into reply from public.forum_replies where id=target_id;
    select * into other from public.forum_profiles where id=reply.author_id;
    if reply.id is null or not (me.id=reply.author_id or me.role='owner' or (me.role='admin' and other.role='member')) then raise exception '权限不足'; end if;
    delete from public.forum_replies where id=reply.id;
  elsif action in ('ban','admin') then
    select * into other from public.forum_profiles where id=target_user;
    if other.id is null or other.id=me.id then raise exception '目标用户无效'; end if;
    if action='admin' then
      if me.role<>'owner' or other.role='owner' then raise exception '只有站主可以设置管理员'; end if;
      update public.forum_profiles set role=case when role='admin' then 'member' else 'admin' end where id=other.id;
    else
      if not (me.role='owner' and other.role<>'owner' or me.role='admin' and other.role='member') then raise exception '不能管理同级或更高级用户'; end if;
      update public.forum_profiles set banned=not banned where id=other.id;
    end if;
  else raise exception '未知操作'; end if;
end $$;
revoke all on function public.forum_init() from public, anon;
revoke all on function public.forum_action(text,bigint,text,text,bigint,uuid) from public, anon;
grant execute on function public.forum_init() to authenticated;
grant execute on function public.forum_action(text,bigint,text,text,bigint,uuid) to authenticated;
grant select on public.forum_profiles,public.forum_posts,public.forum_replies,public.forum_likes to anon,authenticated;
-- Existing columns contain unverified author names. No automatic ownership migration.
commit;


