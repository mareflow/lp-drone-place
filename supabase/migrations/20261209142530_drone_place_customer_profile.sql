create function dp_private.valid_customer_fleet(fleet jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare drone jsonb;
begin
  if jsonb_typeof(fleet) is distinct from 'array' then
    return false;
  end if;
  if jsonb_array_length(fleet) > 100 then
    return false;
  end if;

  for drone in select value from jsonb_array_elements(fleet)
  loop
    if jsonb_typeof(drone) is distinct from 'object'
      or jsonb_typeof(drone->'model') is distinct from 'string'
      or length(trim(drone->>'model')) not between 2 and 120
      or jsonb_typeof(drone->'quantity') is distinct from 'number'
      or drone->>'quantity' !~ '^[1-9][0-9]{0,4}$'
    then
      return false;
    end if;
  end loop;
  return true;
end
$$;

revoke execute on function dp_private.valid_customer_fleet(jsonb) from public, anon, authenticated;
grant execute on function dp_private.valid_customer_fleet(jsonb) to authenticated;

alter table public.dp_customers
  add column customer_type text check (customer_type in ('pf', 'pj')),
  add column document text constraint dp_customers_document_key unique,
  add column activity text check (activity in ('hobby', 'seguranca', 'mapeamento')),
  add column city text check (length(city) <= 120),
  add column state text check (state in (
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
    'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
  )),
  add column postal_code text check (postal_code ~ '^[0-9]{8}$'),
  add column street text check (length(street) <= 160),
  add column street_number text check (length(street_number) <= 20),
  add column district text check (length(district) <= 100),
  add column address_extra text check (length(address_extra) <= 120),
  add column legal_name text check (length(legal_name) <= 160),
  add column contact_name text check (length(contact_name) <= 140),
  add column company_size text check (company_size in ('mei', 'micro', 'small', 'medium', 'large')),
  add column fleet jsonb not null default '[]'::jsonb check (dp_private.valid_customer_fleet(fleet)),
  add constraint dp_customers_document_type_check check (
    document is null or case customer_type
      when 'pf' then document ~ '^[0-9]{11}$'
      when 'pj' then document ~ '^[A-Z0-9]{12}[0-9]{2}$'
      else false
    end
  ),
  add constraint dp_customers_company_fields_check check (
    customer_type is not distinct from 'pj'
    or (legal_name is null and contact_name is null and company_size is null and fleet = '[]'::jsonb)
  );

grant insert (
  customer_type, document, activity, city, state, postal_code, street, street_number,
  district, address_extra, legal_name, contact_name, company_size, fleet
), update (
  customer_type, document, activity, city, state, postal_code, street, street_number,
  district, address_extra, legal_name, contact_name, company_size, fleet
) on public.dp_customers to authenticated;
