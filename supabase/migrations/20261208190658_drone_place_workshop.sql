create schema dp_private;
revoke all on schema dp_private from public;
grant usage on schema dp_private to anon, authenticated;

create table public.dp_staff (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (length(name) between 2 and 100),
  email text not null,
  role text not null check (role in ('owner', 'technician')),
  created_at timestamptz not null default now()
);

create sequence public.dp_order_numbers start 1049;
create table public.dp_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('DP-' || nextval('public.dp_order_numbers')),
  tracking_code text not null unique default ('DP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 20))),
  customer_name text not null check (length(customer_name) between 2 and 140),
  email text not null check (length(email) between 5 and 254),
  phone text not null default '' check (length(phone) <= 40),
  model text not null check (length(model) between 2 and 120),
  serial text not null default '' check (length(serial) <= 100),
  description text not null check (length(description) between 3 and 2400),
  status text not null default 'awaiting_shipping' check (status in (
    'awaiting_shipping', 'shipped', 'received', 'diagnosis', 'awaiting_approval',
    'repair', 'testing', 'ready', 'delivered', 'cancelled'
  )),
  delivery_method text not null default 'shipping' check (delivery_method in ('shipping', 'dropoff')),
  appointment_status text not null default 'none' check (appointment_status in ('none','requested','confirmed','completed','cancelled')),
  appointment_at timestamptz,
  shipped_at timestamptz,
  received_at timestamptz,
  delivered_at timestamptz,
  inbound_tracking text not null default '' check (length(inbound_tracking) <= 100),
  outbound_tracking text not null default '' check (length(outbound_tracking) <= 100),
  assigned_to uuid references public.dp_staff(id) on delete set null,
  public_note text not null default '' check (length(public_note) <= 1200),
  internal_note text not null default '' check (length(internal_note) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (appointment_status in ('none','cancelled') or appointment_at is not null)
);

create table public.dp_order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.dp_orders(id) on delete cascade,
  kind text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  actor uuid references public.dp_staff(id) on delete set null
);

create sequence public.dp_quote_numbers start 301;
create table public.dp_quotes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('ORC-' || nextval('public.dp_quote_numbers')),
  order_id uuid not null references public.dp_orders(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft','sent','approved','declined')),
  valid_until date not null,
  items jsonb not null,
  terms text not null default '' check (length(terms) <= 2400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function dp_private.valid_quote(items jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare item jsonb;
begin
  if jsonb_typeof(items) <> 'array' then return false; end if;
  if jsonb_array_length(items) not between 1 and 40 then return false; end if;
  for item in select value from jsonb_array_elements(items) loop
    if jsonb_typeof(item) <> 'object'
      or coalesce(length(item->>'description'), 0) not between 1 and 240
      or coalesce(item->>'quantity', '') !~ '^[1-9][0-9]{0,3}$'
      or coalesce(item->>'unit_cents', '') !~ '^[0-9]{1,9}$'
    then return false;
    end if;
  end loop;
  return true;
end
$$;
alter table public.dp_quotes add constraint dp_quote_items_check check (dp_private.valid_quote(items));

create table public.dp_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.dp_orders(id) on delete restrict,
  kind text not null check (kind in ('income','expense')),
  description text not null check (length(description) between 2 and 240),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 999999999999),
  due_on date not null,
  paid_on date,
  method text not null default '' check (length(method) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table dp_private.settings (
  key text primary key,
  value_hash bytea not null
);
create table dp_private.invites (
  token_hash bytea primary key,
  email text,
  role text not null check (role in ('owner', 'technician')),
  expires_at timestamptz not null,
  used_at timestamptz
);

alter table public.dp_staff enable row level security;
alter table public.dp_orders enable row level security;
alter table public.dp_order_events enable row level security;
alter table public.dp_quotes enable row level security;
alter table public.dp_transactions enable row level security;
alter table dp_private.settings enable row level security;
alter table dp_private.invites enable row level security;

create index dp_orders_assigned_idx on public.dp_orders(assigned_to);
create index dp_orders_recent_idx on public.dp_orders(created_at desc);
create index dp_orders_appointment_idx on public.dp_orders(appointment_at) where appointment_at is not null;
create index dp_events_order_idx on public.dp_order_events(order_id, created_at desc);
create index dp_events_actor_idx on public.dp_order_events(actor);
create index dp_quotes_order_idx on public.dp_quotes(order_id);
create index dp_transactions_order_idx on public.dp_transactions(order_id);

create function dp_private.staff_role()
returns text language sql stable security definer set search_path = ''
as $$ select role from public.dp_staff where id = (select auth.uid()) $$;

create policy dp_read_staff on public.dp_staff for select to authenticated
  using (id = (select auth.uid()) or (select dp_private.staff_role()) is not null);
create policy dp_read_orders on public.dp_orders for select to authenticated
  using ((select dp_private.staff_role()) is not null);
create policy dp_add_orders on public.dp_orders for insert to authenticated
  with check ((select dp_private.staff_role()) is not null);
create policy dp_edit_orders on public.dp_orders for update to authenticated
  using ((select dp_private.staff_role()) is not null)
  with check ((select dp_private.staff_role()) is not null);
create policy dp_read_events on public.dp_order_events for select to authenticated
  using ((select dp_private.staff_role()) is not null);
create policy dp_read_quotes on public.dp_quotes for select to authenticated
  using ((select dp_private.staff_role()) is not null);
create policy dp_add_quotes on public.dp_quotes for insert to authenticated
  with check ((select dp_private.staff_role()) is not null);
create policy dp_edit_quotes on public.dp_quotes for update to authenticated
  using ((select dp_private.staff_role()) is not null)
  with check ((select dp_private.staff_role()) is not null);
create policy dp_read_transactions on public.dp_transactions for select to authenticated
  using ((select dp_private.staff_role()) = 'owner');
create policy dp_add_transactions on public.dp_transactions for insert to authenticated
  with check ((select dp_private.staff_role()) = 'owner');
create policy dp_edit_transactions on public.dp_transactions for update to authenticated
  using ((select dp_private.staff_role()) = 'owner')
  with check ((select dp_private.staff_role()) = 'owner');

revoke all on public.dp_staff, public.dp_orders, public.dp_order_events, public.dp_quotes, public.dp_transactions from public, anon, authenticated;
grant select on public.dp_staff, public.dp_orders, public.dp_order_events, public.dp_quotes, public.dp_transactions to authenticated;
grant insert (customer_name,email,phone,model,serial,description,status,delivery_method,appointment_status,appointment_at,shipped_at,received_at,delivered_at,inbound_tracking,outbound_tracking,assigned_to,public_note,internal_note) on public.dp_orders to authenticated;
grant update (customer_name,email,phone,model,serial,description,status,delivery_method,appointment_status,appointment_at,shipped_at,received_at,delivered_at,inbound_tracking,outbound_tracking,assigned_to,public_note,internal_note) on public.dp_orders to authenticated;
grant insert (order_id,status,valid_until,items,terms) on public.dp_quotes to authenticated;
grant update (status,valid_until,items,terms) on public.dp_quotes to authenticated;
grant insert (order_id,kind,description,amount_cents,due_on,paid_on,method) on public.dp_transactions to authenticated;
grant update (order_id,kind,description,amount_cents,due_on,paid_on,method) on public.dp_transactions to authenticated;
revoke all on sequence public.dp_order_numbers, public.dp_quote_numbers, public.dp_order_events_id_seq from public, anon, authenticated;
grant usage on sequence public.dp_order_numbers, public.dp_quote_numbers to authenticated;

create function dp_private.touch()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end
$$;
create trigger dp_touch_order before update on public.dp_orders for each row execute function dp_private.touch();
create trigger dp_touch_quote before update on public.dp_quotes for each row execute function dp_private.touch();
create trigger dp_touch_transaction before update on public.dp_transactions for each row execute function dp_private.touch();

create function dp_private.record_order_event()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  author uuid := (select id from public.dp_staff where id = (select auth.uid()));
begin
  if tg_op = 'INSERT' then
    insert into public.dp_order_events(order_id, kind, actor)
      values (new.id, 'created', author);
  end if;

  if (tg_op = 'INSERT' and new.status <> 'awaiting_shipping')
    or (tg_op = 'UPDATE' and new.status is distinct from old.status) then
    insert into public.dp_order_events(order_id, kind, actor) values (new.id, new.status, author);
  end if;

  if (tg_op = 'INSERT' and new.appointment_status <> 'none')
    or (tg_op = 'UPDATE' and (new.appointment_status, new.appointment_at) is distinct from (old.appointment_status, old.appointment_at)) then
    insert into public.dp_order_events(order_id, kind, actor)
      values (new.id, 'appointment_' || new.appointment_status, author);
  end if;

  if new.public_note <> '' and (tg_op = 'INSERT' or new.public_note is distinct from old.public_note) then
    insert into public.dp_order_events(order_id, kind, note, actor)
      values (new.id, 'update', new.public_note, author);
  end if;
  return new;
end
$$;
create trigger dp_log_order after insert or update on public.dp_orders for each row execute function dp_private.record_order_event();

create function dp_private.check_portal_secret(portal_secret text)
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if portal_secret is null or not exists (
    select from dp_private.settings where key = 'portal' and value_hash = sha256(convert_to(portal_secret, 'UTF8'))
  ) then
    raise exception 'Acesso ao portal indisponível' using errcode = '42501';
  end if;
end
$$;

create function dp_private.portal_request(portal_secret text, input jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  result public.dp_orders;
  appointment timestamptz := (input->>'appointment_at')::timestamptz;
  customer_email text := lower(trim(input->>'email'));
begin
  perform dp_private.check_portal_secret(portal_secret);
  if appointment is null or appointment <= now() or appointment > now() + interval '180 days' then
    raise exception 'Escolha um horário futuro nos próximos 180 dias' using errcode = '22023';
  end if;
  if customer_email is null or customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Informe um e-mail válido' using errcode = '22023';
  end if;

  insert into public.dp_orders (customer_name,email,phone,model,description,delivery_method,appointment_at,appointment_status)
  values (trim(input->>'customer_name'), customer_email, coalesce(trim(input->>'phone'), ''),
    trim(input->>'model'), trim(input->>'description'), input->>'delivery_method', appointment, 'requested')
  returning * into result;
  return jsonb_build_object('code', result.code, 'tracking_code', result.tracking_code, 'email', result.email);
end
$$;

create function dp_private.portal_track(portal_secret text, input_code text, input_email text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  perform dp_private.check_portal_secret(portal_secret);
  select jsonb_build_object(
    'code', o.code, 'model', o.model, 'status', o.status, 'delivery_method', o.delivery_method,
    'appointment_status', o.appointment_status, 'appointment_at', o.appointment_at,
    'shipped_at', o.shipped_at, 'received_at', o.received_at, 'delivered_at', o.delivered_at,
    'inbound_tracking', o.inbound_tracking, 'outbound_tracking', o.outbound_tracking,
    'events', coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'note', e.note, 'created_at', e.created_at) order by e.id desc)
      from public.dp_order_events e where e.order_id = o.id), '[]'::jsonb)
  ) into result
  from public.dp_orders o
  where o.tracking_code = upper(trim(input_code)) and lower(o.email) = lower(trim(input_email));
  return result;
end
$$;

create function dp_private.issue_invite(invited_email text, invited_role text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  invite_token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  normalized_email text := lower(trim(invited_email));
begin
  if (select auth.uid()) is null or dp_private.staff_role() is distinct from 'owner' then
    raise exception 'Permissão insuficiente' using errcode = '42501';
  end if;
  if normalized_email is null or length(normalized_email) > 254
    or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Informe um e-mail válido' using errcode = '22023';
  end if;
  insert into dp_private.invites(token_hash,email,role,expires_at)
  values (sha256(convert_to(invite_token,'UTF8')), normalized_email, invited_role, now() + interval '7 days');
  return invite_token;
end
$$;

create function dp_private.claim_invite(invite_token text, staff_name text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  caller_email text;
  invite dp_private.invites;
begin
  select lower(email) into caller_email from auth.users where id = caller and email_confirmed_at is not null;
  if caller is null or caller_email is null then
    raise exception 'Confirme seu e-mail antes de ativar o acesso' using errcode = '42501';
  end if;
  select * into invite from dp_private.invites where token_hash = sha256(convert_to(trim(invite_token),'UTF8')) for update;
  if not found or invite.used_at is not null or invite.expires_at <= now()
    or (invite.email is not null and invite.email <> caller_email) then
    raise exception 'Convite inválido, expirado ou usado' using errcode = '22023';
  end if;
  insert into public.dp_staff(id, name, email, role) values (caller, trim(staff_name), caller_email, invite.role);
  update dp_private.invites set used_at = now() where token_hash = invite.token_hash;
  return invite.role;
end
$$;

create function public.dp_portal_request(portal_secret text, input jsonb)
returns jsonb language sql set search_path = ''
as $$ select dp_private.portal_request(portal_secret, input) $$;
create function public.dp_portal_track(portal_secret text, input_code text, input_email text)
returns jsonb language sql stable set search_path = ''
as $$ select dp_private.portal_track(portal_secret, input_code, input_email) $$;
create function public.dp_issue_invite(invited_email text, invited_role text)
returns text language sql set search_path = ''
as $$ select dp_private.issue_invite(invited_email, invited_role) $$;
create function public.dp_claim_invite(invite_token text, staff_name text)
returns text language sql set search_path = ''
as $$ select dp_private.claim_invite(invite_token, staff_name) $$;

revoke execute on all functions in schema dp_private from public, anon, authenticated;
revoke execute on function public.dp_portal_request(text,jsonb), public.dp_portal_track(text,text,text), public.dp_issue_invite(text,text), public.dp_claim_invite(text,text) from public, anon, authenticated;
grant execute on function dp_private.portal_request(text,jsonb), dp_private.portal_track(text,text,text), public.dp_portal_request(text,jsonb), public.dp_portal_track(text,text,text) to anon;
grant execute on function dp_private.staff_role(), dp_private.valid_quote(jsonb), dp_private.issue_invite(text,text), dp_private.claim_invite(text,text), public.dp_issue_invite(text,text), public.dp_claim_invite(text,text) to authenticated;
