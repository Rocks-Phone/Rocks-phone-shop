-- Rock's Phone — Supabase setup (paste in Supabase SQL Editor and Run)
create table if not exists repairs (id text primary key, name text, phone text, model text, problem text, status text, est numeric, final numeric, part text, qty numeric, paid numeric, date text);
create table if not exists products (name text primary key, cat text, buy numeric, sell numeric, qty numeric, low numeric);
create table if not exists customers (phone text primary key, name text, visits numeric, balance numeric);
create table if not exists sales (id text primary key, date text, product text, qty numeric, total numeric, paid numeric, phone text, name text);
alter table repairs enable row level security;
alter table products enable row level security;
alter table customers enable row level security;
alter table sales enable row level security;
create policy "open" on repairs for all using (true) with check (true);
create policy "open" on products for all using (true) with check (true);
create policy "open" on customers for all using (true) with check (true);
create policy "open" on sales for all using (true) with check (true);
-- v3.1.4: payment method on sales (BaridiMob / EDAHABIA / CIB) + transfer reference
alter table sales add column if not exists pay_method text;
alter table sales add column if not exists pay_ref text;
