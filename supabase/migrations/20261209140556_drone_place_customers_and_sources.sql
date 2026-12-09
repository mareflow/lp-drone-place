create table public.dp_customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 140),
  email text not null constraint dp_customers_email_key unique
    check (length(email) between 5 and 254 and email = lower(trim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+$'),
  phone text not null default '' check (length(phone) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.dp_customers enable row level security;

create policy dp_read_customers on public.dp_customers for select to authenticated
  using ((select dp_private.staff_role()) is not null);
create policy dp_add_customers on public.dp_customers for insert to authenticated
  with check ((select dp_private.staff_role()) is not null);
create policy dp_edit_customers on public.dp_customers for update to authenticated
  using ((select dp_private.staff_role()) is not null)
  with check ((select dp_private.staff_role()) is not null);

revoke all on public.dp_customers from public, anon, authenticated;
grant select on public.dp_customers to authenticated;
grant insert (name, email, phone), update (name, email, phone) on public.dp_customers to authenticated;

create trigger dp_touch_customer before update on public.dp_customers
  for each row execute function dp_private.touch();

alter table public.dp_orders
  add column customer_id uuid references public.dp_customers(id) on delete restrict,
  add column lead_source text check (lead_source in (
    'google', 'facebook', 'instagram', 'indicacao', 'cliente', 'passante', 'outros'
  ));

insert into public.dp_customers (name, email, phone, created_at)
select distinct on (lower(trim(email)))
  customer_name, lower(trim(email)), phone,
  min(created_at) over (partition by lower(trim(email)))
from public.dp_orders
where length(lower(trim(email))) between 5 and 254
  and lower(trim(email)) ~ '^[^[:space:]@]+@[^[:space:]@]+$'
  and length(trim(customer_name)) between 2 and 140
order by lower(trim(email)), updated_at desc, id desc;

update public.dp_orders as orders
set customer_id = customers.id
from public.dp_customers as customers
where customers.email = lower(trim(orders.email));

create index dp_orders_customer_idx on public.dp_orders(customer_id);

grant insert (customer_id, lead_source), update (lead_source) on public.dp_orders to authenticated;

create function dp_private.attach_order_customer()
returns trigger language plpgsql set search_path = ''
as $$
declare
  profile public.dp_customers;
begin
  if new.lead_source is null then
    raise exception 'Selecione a origem da ordem de serviço.' using errcode = '23502';
  end if;

  if new.customer_id is null then
    insert into public.dp_customers (name, email, phone)
    values (trim(new.customer_name), lower(trim(new.email)), trim(new.phone))
    on conflict (email) do nothing
    returning * into profile;

    if not found then
      select * into profile from public.dp_customers where email = lower(trim(new.email));
    end if;
  else
    select * into profile from public.dp_customers where id = new.customer_id;
  end if;

  if profile.id is null then
    raise exception 'Selecione um cliente cadastrado.' using errcode = '23503';
  end if;

  new.customer_id := profile.id;
  new.customer_name := profile.name;
  new.email := profile.email;
  new.phone := profile.phone;
  return new;
end
$$;

revoke execute on function dp_private.attach_order_customer() from public, anon, authenticated;
create trigger dp_link_order_customer before insert on public.dp_orders
  for each row execute function dp_private.attach_order_customer();

revoke execute on function public.dp_portal_request(text, jsonb) from anon;
revoke execute on function dp_private.portal_request(text, jsonb) from anon;

create or replace function dp_private.portal_track(portal_secret text, input_code text, input_email text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  perform dp_private.check_portal_secret(portal_secret);
  select jsonb_build_object(
    'code', o.code, 'model', o.model, 'status', o.status, 'delivery_method', o.delivery_method,
    'shipped_at', o.shipped_at, 'received_at', o.received_at, 'delivered_at', o.delivered_at,
    'inbound_tracking', o.inbound_tracking, 'outbound_tracking', o.outbound_tracking,
    'events', coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'note', e.note, 'created_at', e.created_at) order by e.id desc)
      from public.dp_order_events e
      where e.order_id = o.id and not starts_with(e.kind, 'appointment_')), '[]'::jsonb)
  ) into result
  from public.dp_orders o
  where o.tracking_code = upper(trim(input_code)) and lower(trim(o.email)) = lower(trim(input_email));
  return result;
end
$$;
