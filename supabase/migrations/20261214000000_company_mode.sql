-- Company mode: organisations, brand lock, employees, bulk generation, kits.
--
-- Security model (see CLAUDE.md "Company mode — data model & security"):
--  * RLS is enabled on EVERY table; policies are written `to authenticated` only, so anon sees nothing.
--  * Tenancy = org_id on every row. Cross-table references carry org_id in composite foreign keys,
--    so a row can never point at another organisation's row, even with a guessed UUID.
--  * Role checks live in SECURITY DEFINER helpers in the unexposed `private` schema.
--  * Guard triggers enforce what policies can't express (role escalation, locked brand fields,
--    worker-owned kit columns). The worker uses the service role and bypasses RLS + guards.

create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create type public.org_role as enum ('owner', 'admin', 'employee');
create type public.kit_status as enum ('queued', 'rendering', 'failed', 'pending_approval', 'rejected', 'released');

-- ── Tables ──────────────────────────────────────────────────────────────────

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  -- When true, admins review a grid of kits before employees can see them.
  require_approval boolean not null default true,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.memberships (
  org_id uuid not null references public.organisations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_role not null,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

-- One brand lock per organisation (created with the organisation).
create table public.brand_locks (
  org_id uuid primary key references public.organisations (id) on delete cascade,
  name text not null default '' check (length(name) <= 60),
  -- Storage path in bucket `brand-assets`, always "<org_id>/…".
  logo_path text check (logo_path is null or logo_path like org_id::text || '/%'),
  -- Theme generator input: {"base":"#rrggbb","accent":"#rrggbb"}.
  palette jsonb check (palette is null or (palette ? 'base' and palette ? 'accent')),
  -- {"sans":"geist|inter","serif":"instrument-serif|playfair"}
  fonts jsonb not null default '{"sans":"geist","serif":"instrument-serif"}',
  allowed_presets text[] not null default '{midnight-glow}' check (cardinality(allowed_presets) >= 1),
  -- Approved headlines: array of BannerSpec headline-part arrays (exactly one accent part each).
  taglines jsonb not null default '[]' check (jsonb_typeof(taglines) = 'array'),
  -- Approved supporting lines (BannerSpec.subline).
  claims text[] not null default '{}',
  chips text[] not null default '{}' check (cardinality(chips) <= 4),
  cta text check (cta is null or length(cta) <= 24),
  required_elements text[] not null default '{logo}' check (required_elements <@ array['logo']),
  -- Fields employees may change. Everything else is locked to the admin's values.
  unlocked text[] not null default '{photo}'
    check (unlocked <@ array['photo', 'preset', 'tagline', 'claim', 'chips', 'cta']),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  -- Set automatically once a CONFIRMED auth user with this email exists (magic link).
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (length(btrim(name)) between 1 and 120),
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  job_title text not null default '' check (length(job_title) <= 60),
  department text not null default '' check (length(department) <= 80),
  -- External photo from the CSV (optional) …
  photo_url text check (photo_url is null or photo_url ~ '^https?://'),
  -- … or an uploaded/confirmed photo in bucket `photos` at "<org_id>/<employee_id>/…".
  photo_path text check (photo_path is null or photo_path like org_id::text || '/' || id::text || '/%'),
  created_at timestamptz not null default now(),
  unique (org_id, email),
  unique (id, org_id)
);
create index employees_user_idx on public.employees (user_id);

create table public.bulk_jobs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  source_filename text check (source_filename is null or length(source_filename) <= 200),
  total int not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  unique (id, org_id)
);

-- One kit per employee; a new bulk run or an employee edit regenerates it in place.
create table public.kits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  employee_id uuid not null unique,
  job_id uuid,
  status public.kit_status not null default 'queued',
  attempts int not null default 0,
  error text,
  -- Worker output: up to 3 best variants [{spec, hash, path, score, review}], best first.
  variants jsonb not null default '[]' check (jsonb_typeof(variants) = 'array'),
  selected_variant int check (selected_variant is null or selected_variant >= 0),
  -- Employee choices for UNLOCKED fields only (validated by kits_guard).
  overrides jsonb not null default '{}' check (jsonb_typeof(overrides) = 'object'),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or length(review_note) <= 500),
  released_at timestamptz,
  updated_at timestamptz not null default now(),
  -- Composite FKs: the employee and the job must belong to the kit's organisation.
  foreign key (employee_id, org_id) references public.employees (id, org_id) on delete cascade,
  foreign key (job_id, org_id) references public.bulk_jobs (id, org_id) on delete set null (job_id)
);
create index kits_org_status_idx on public.kits (org_id, status);
create index kits_job_idx on public.kits (job_id);

-- ── Helpers (SECURITY DEFINER: they read memberships without recursing into RLS) ──

-- The worker (service_role) and migrations/tests connected as postgres are trusted.
create function private.is_trusted() returns boolean
language sql stable set search_path = '' as $$
  select current_user in ('postgres', 'service_role', 'supabase_admin')
$$;

create function private.has_role(p_org uuid, p_roles public.org_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = auth.uid() and m.role = any (p_roles)
  )
$$;

create function private.is_member(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(p_org, '{owner,admin,employee}')
$$;

create function private.is_admin(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(p_org, '{owner,admin}')
$$;

-- True if the employee row belongs to the calling user.
create function private.is_my_employee(p_employee uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.employees e where e.id = p_employee and e.user_id = auth.uid())
$$;

create function private.try_uuid(p text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

-- ── RLS ────────────────────────────────────────────────────────────────────

alter table public.organisations enable row level security;
alter table public.memberships enable row level security;
alter table public.brand_locks enable row level security;
alter table public.employees enable row level security;
alter table public.bulk_jobs enable row level security;
alter table public.kits enable row level security;

-- organisations: created only through create_organisation() (makes the caller owner).
create policy org_select on public.organisations for select to authenticated
  using (private.is_member(id));
create policy org_update on public.organisations for update to authenticated
  using (private.is_admin(id)) with check (private.is_admin(id));
create policy org_delete on public.organisations for delete to authenticated
  using (private.has_role(id, '{owner}'));

-- memberships: you see your own; admins see their org's. Only owners grant admin/owner.
create policy mem_select on public.memberships for select to authenticated
  using (user_id = auth.uid() or private.is_admin(org_id));
create policy mem_insert on public.memberships for insert to authenticated
  with check (
    private.has_role(org_id, '{owner}')
    or (private.has_role(org_id, '{admin}') and role = 'employee')
  );
create policy mem_update on public.memberships for update to authenticated
  using (user_id <> auth.uid() and (private.has_role(org_id, '{owner}') or (private.has_role(org_id, '{admin}') and role = 'employee')))
  with check (user_id <> auth.uid() and (private.has_role(org_id, '{owner}') or (private.has_role(org_id, '{admin}') and role = 'employee')));
create policy mem_delete on public.memberships for delete to authenticated
  using (user_id <> auth.uid() and (private.has_role(org_id, '{owner}') or (private.has_role(org_id, '{admin}') and role = 'employee')));

-- brand_locks: every member reads (employees need the unlocked options); admins edit.
create policy brand_select on public.brand_locks for select to authenticated
  using (private.is_member(org_id));
create policy brand_update on public.brand_locks for update to authenticated
  using (private.is_admin(org_id)) with check (private.is_admin(org_id));

-- employees: admins manage; an employee reads and (photo only, see guard) updates their own row.
create policy emp_select on public.employees for select to authenticated
  using (private.is_admin(org_id) or user_id = auth.uid());
create policy emp_insert on public.employees for insert to authenticated
  with check (private.is_admin(org_id));
create policy emp_update on public.employees for update to authenticated
  using (private.is_admin(org_id) or user_id = auth.uid())
  with check (private.is_admin(org_id) or user_id = auth.uid());
create policy emp_delete on public.employees for delete to authenticated
  using (private.is_admin(org_id));

-- bulk_jobs: admins only.
create policy job_select on public.bulk_jobs for select to authenticated
  using (private.is_admin(org_id));
create policy job_insert on public.bulk_jobs for insert to authenticated
  with check (private.is_admin(org_id) and created_by = auth.uid());
create policy job_delete on public.bulk_jobs for delete to authenticated
  using (private.is_admin(org_id));

-- kits: admins see all of their org's; an employee sees their own once it has been released.
create policy kit_select on public.kits for select to authenticated
  using (private.is_admin(org_id) or (released_at is not null and private.is_my_employee(employee_id)));
create policy kit_insert on public.kits for insert to authenticated
  with check (private.is_admin(org_id) and status = 'queued' and variants = '[]' and released_at is null);
create policy kit_update on public.kits for update to authenticated
  using (private.is_admin(org_id) or (released_at is not null and private.is_my_employee(employee_id)))
  with check (private.is_admin(org_id) or (released_at is not null and private.is_my_employee(employee_id)));
create policy kit_delete on public.kits for delete to authenticated
  using (private.is_admin(org_id));

-- Progress per bulk job, computed from kits (no counters to race on). security_invoker → RLS applies.
create view public.bulk_job_progress with (security_invoker = true) as
select
  j.id as job_id,
  j.org_id,
  j.total,
  j.created_at,
  count(k.id) filter (where k.status = 'queued')::int as queued,
  count(k.id) filter (where k.status = 'rendering')::int as rendering,
  count(k.id) filter (where k.status = 'failed')::int as failed,
  count(k.id) filter (where k.status = 'pending_approval')::int as pending_approval,
  count(k.id) filter (where k.status = 'rejected')::int as rejected,
  count(k.id) filter (where k.status = 'released')::int as released,
  count(k.id) filter (where k.status in ('pending_approval', 'rejected', 'released'))::int as done
from public.bulk_jobs j
left join public.kits k on k.job_id = j.id and k.org_id = j.org_id
group by j.id;

-- ── Guards ─────────────────────────────────────────────────────────────────

-- Org ids never move between organisations.
create function private.freeze_org_id() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.org_id is distinct from old.org_id then
    raise exception 'org_id is immutable' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger memberships_freeze_org before update on public.memberships for each row execute function private.freeze_org_id();
create trigger employees_freeze_org before update on public.employees for each row execute function private.freeze_org_id();
create trigger bulk_jobs_freeze_org before update on public.bulk_jobs for each row execute function private.freeze_org_id();
create trigger kits_freeze_org before update on public.kits for each row execute function private.freeze_org_id();
create trigger brand_freeze_org before update on public.brand_locks for each row execute function private.freeze_org_id();

-- The last owner can't be removed or demoted.
create function private.memberships_keep_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_org uuid := coalesce(old.org_id, new.org_id);
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner')
     and not exists (select 1 from public.memberships m where m.org_id = v_org and m.role = 'owner' and m.user_id <> old.user_id)
     and exists (select 1 from public.organisations o where o.id = v_org) then
    raise exception 'an organisation needs at least one owner' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger memberships_keep_owner before update or delete on public.memberships
  for each row execute function private.memberships_keep_owner();

create function private.brand_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger brand_touch before update on public.brand_locks for each row execute function private.brand_touch();

-- Employees may change only their photo_path on their own row; user_id is system-managed.
create function private.employees_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.is_trusted() then return new; end if;
  if new.user_id is distinct from old.user_id and new.email = old.email then
    raise exception 'user_id is managed by the system' using errcode = '42501';
  end if;
  if not private.is_admin(old.org_id) then
    if (to_jsonb(new) - 'photo_path') is distinct from (to_jsonb(old) - 'photo_path') then
      raise exception 'employees may only change their photo' using errcode = '42501';
    end if;
    if not exists (select 1 from public.brand_locks b where b.org_id = old.org_id and 'photo' = any (b.unlocked)) then
      raise exception 'the photo is locked by your organisation' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger employees_guard before update on public.employees for each row execute function private.employees_guard();

-- Kit transitions.
--   worker (trusted): anything.
--   admin: queue (retry/regenerate), approve (→ released), reject; never writes worker output.
--   employee: pick a variant, edit UNLOCKED overrides (→ queued for re-render). Nothing else.
create function private.kits_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_brand public.brand_locks;
  v_key text;
  v_val jsonb;
  v_worker_cols constant text[] := array['variants', 'attempts', 'error'];
  v_changed text[];
begin
  if private.is_trusted() then
    new.updated_at := now();
    return new;
  end if;

  select array_agg(n.key) into v_changed
  from jsonb_each(to_jsonb(new)) n
  join jsonb_each(to_jsonb(old)) o using (key)
  where n.value is distinct from o.value and n.key <> 'updated_at';
  v_changed := coalesce(v_changed, '{}');

  if v_changed && v_worker_cols then
    raise exception 'variants/attempts/error are written by the render worker only' using errcode = '42501';
  end if;

  if private.is_admin(old.org_id) then
    if new.status is distinct from old.status then
      if new.status = 'released' then
        if old.status not in ('pending_approval', 'rejected') or jsonb_array_length(old.variants) = 0 then
          raise exception 'only rendered kits can be released' using errcode = '42501';
        end if;
        new.released_at := now();
        new.reviewed_by := auth.uid();
        new.reviewed_at := now();
      elsif new.status = 'rejected' then
        if old.status not in ('pending_approval', 'released') then
          raise exception 'only rendered kits can be rejected' using errcode = '42501';
        end if;
        new.reviewed_by := auth.uid();
        new.reviewed_at := now();
      elsif new.status = 'queued' then
        if old.status = 'rendering' then
          raise exception 'kit is rendering' using errcode = '42501';
        end if;
      else
        raise exception 'admins can only queue, release or reject kits' using errcode = '42501';
      end if;
    end if;
    if new.released_at is distinct from old.released_at and new.status <> 'released' then
      raise exception 'released_at is system-managed' using errcode = '42501';
    end if;
    new.updated_at := now();
    return new;
  end if;

  -- Employee (RLS already proved: own kit, released at least once).
  if not (v_changed <@ array['selected_variant', 'overrides', 'status']) then
    raise exception 'employees may only choose a variant or edit unlocked fields' using errcode = '42501';
  end if;
  if new.selected_variant is not null and new.selected_variant >= jsonb_array_length(new.variants) then
    raise exception 'no such variant' using errcode = '22023';
  end if;
  if new.status is distinct from old.status then
    -- Re-render after an edit; only from a settled state.
    if new.status <> 'queued' or old.status not in ('released', 'pending_approval', 'rejected', 'failed') then
      raise exception 'employees can only request a re-render' using errcode = '42501';
    end if;
  end if;

  if new.overrides is distinct from old.overrides then
    select * into v_brand from public.brand_locks b where b.org_id = old.org_id;
    for v_key, v_val in select key, value from jsonb_each(new.overrides) loop
      if not (v_key = any (v_brand.unlocked)) or v_key = 'photo' then
        raise exception 'field "%" is locked by your organisation', v_key using errcode = '42501';
      end if;
      if v_key = 'preset' and not (jsonb_typeof(v_val) = 'string' and (v_val #>> '{}') = any (v_brand.allowed_presets)) then
        raise exception 'preset is not allowed' using errcode = '22023';
      elsif v_key = 'tagline' and not (jsonb_typeof(v_val) = 'number' and (v_val #>> '{}')::numeric between 0 and jsonb_array_length(v_brand.taglines) - 1
                                       and (v_val #>> '{}')::numeric = trunc((v_val #>> '{}')::numeric)) then
        raise exception 'tagline must be an approved tagline index' using errcode = '22023';
      elsif v_key = 'claim' and not (jsonb_typeof(v_val) = 'number' and (v_val #>> '{}')::numeric between 0 and cardinality(v_brand.claims) - 1
                                     and (v_val #>> '{}')::numeric = trunc((v_val #>> '{}')::numeric)) then
        raise exception 'claim must be an approved claim index' using errcode = '22023';
      elsif v_key = 'chips' and not (jsonb_typeof(v_val) = 'array' and jsonb_array_length(v_val) <= 4
            and not exists (select 1 from jsonb_array_elements(v_val) c where jsonb_typeof(c) <> 'string' or length(c #>> '{}') not between 1 and 28)) then
        raise exception 'chips: up to 4 strings of 1-28 characters' using errcode = '22023';
      elsif v_key = 'cta' and not (jsonb_typeof(v_val) = 'string' and length(v_val #>> '{}') between 1 and 24) then
        raise exception 'cta: 1-24 characters' using errcode = '22023';
      end if;
    end loop;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger kits_guard before update on public.kits for each row execute function private.kits_guard();

-- ── Account linking: employee rows ↔ confirmed auth users (magic link) ──────

create function private.link_employee_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.email = old.email then return new; end if;
  select u.id into new.user_id from auth.users u
  where lower(u.email) = new.email and u.email_confirmed_at is not null
  limit 1;
  return new;
end $$;
create trigger employees_link_user before insert or update of email on public.employees
  for each row execute function private.link_employee_user();

create function private.sync_employee_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.user_id is not null and old.user_id is distinct from new.user_id then
    delete from public.memberships m
    where m.org_id = old.org_id and m.user_id = old.user_id and m.role = 'employee'
      and not exists (select 1 from public.employees e where e.org_id = old.org_id and e.user_id = old.user_id and e.id <> old.id);
  end if;
  if new.user_id is not null then
    insert into public.memberships (org_id, user_id, role) values (new.org_id, new.user_id, 'employee')
    on conflict (org_id, user_id) do nothing; -- admins who are also employees keep their role
  end if;
  return new;
end $$;
create trigger employees_sync_membership after insert or update of user_id on public.employees
  for each row execute function private.sync_employee_membership();

-- When a user confirms their email (first magic-link sign-in), claim matching employee rows.
create function private.claim_employees() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null or old.email is distinct from new.email) then
    update public.employees e set user_id = new.id
    where e.email = lower(new.email) and e.user_id is null;
  end if;
  return new;
end $$;
create trigger on_auth_user_confirmed after insert or update of email_confirmed_at, email on auth.users
  for each row execute function private.claim_employees();

-- ── RPC ────────────────────────────────────────────────────────────────────

create function public.create_organisation(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  insert into public.organisations (name, created_by) values (btrim(p_name), auth.uid()) returning id into v_org;
  insert into public.memberships (org_id, user_id, role) values (v_org, auth.uid(), 'owner');
  insert into public.brand_locks (org_id, name) values (v_org, left(btrim(p_name), 60));
  return v_org;
end $$;
revoke all on function public.create_organisation(text) from public, anon;
grant execute on function public.create_organisation(text) to authenticated;

-- ── Storage ────────────────────────────────────────────────────────────────
-- Paths: brand-assets/<org>/…, photos/<org>/<employee>/…, kits/<org>/<employee>/<kit>/…

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('brand-assets', 'brand-assets', false, 2097152, array['image/png', 'image/svg+xml', 'image/webp', 'image/jpeg']),
  ('photos', 'photos', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('kits', 'kits', false, 20971520, array['image/png', 'application/zip'])
on conflict (id) do nothing;

create function private.storage_org(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select private.try_uuid((storage.foldername(p_name))[1])
$$;
create function private.storage_employee(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select private.try_uuid((storage.foldername(p_name))[2])
$$;

-- The employee folder must belong to the org folder.
create function private.storage_is_my_employee(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.employees e
    where e.id = private.storage_employee(p_name) and e.org_id = private.storage_org(p_name) and e.user_id = auth.uid()
  )
$$;

create function private.storage_employee_in_org(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.employees e
    where e.id = private.storage_employee(p_name) and e.org_id = private.storage_org(p_name)
  )
$$;

create function private.storage_kit_released(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.kits k
    where k.org_id = private.storage_org(p_name) and k.employee_id = private.storage_employee(p_name)
      and k.id = private.try_uuid((storage.foldername(p_name))[3]) and k.status = 'released'
  )
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

create policy brand_assets_read on storage.objects for select to authenticated
  using (bucket_id = 'brand-assets' and private.is_member(private.storage_org(name)));
create policy brand_assets_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'brand-assets' and private.is_admin(private.storage_org(name)));
create policy brand_assets_update on storage.objects for update to authenticated
  using (bucket_id = 'brand-assets' and private.is_admin(private.storage_org(name)))
  with check (bucket_id = 'brand-assets' and private.is_admin(private.storage_org(name)));
create policy brand_assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'brand-assets' and private.is_admin(private.storage_org(name)));

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (
    (private.is_admin(private.storage_org(name)) and private.storage_employee_in_org(name))
    or private.storage_is_my_employee(name)));
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (
    (private.is_admin(private.storage_org(name)) and private.storage_employee_in_org(name))
    or private.storage_is_my_employee(name)));
create policy photos_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (
    (private.is_admin(private.storage_org(name)) and private.storage_employee_in_org(name))
    or private.storage_is_my_employee(name)))
  with check (bucket_id = 'photos' and (
    (private.is_admin(private.storage_org(name)) and private.storage_employee_in_org(name))
    or private.storage_is_my_employee(name)));
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (
    (private.is_admin(private.storage_org(name)) and private.storage_employee_in_org(name))
    or private.storage_is_my_employee(name)));

-- Rendered kits are written by the worker (service role) only.
create policy kits_read on storage.objects for select to authenticated
  using (bucket_id = 'kits' and (
    private.is_admin(private.storage_org(name))
    or (private.storage_is_my_employee(name) and private.storage_kit_released(name))));
