-- Enable PostGIS extension for geospatial queries
create extension if not exists postgis;

-- Create the events table
create table public.events (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  title text not null,
  description text,
  date timestamp with time zone not null,
  location_name text,
  latitude float not null, -- Stocker aussi en float pour facilité d'usage front
  longitude float not null,
  -- PostGIS geometry column
  coordinates geometry(Point, 4326), 
  source_url text unique,
  source_name text,
  category text check (category in ('Emeute', 'Agression', 'Manifestation', 'Autre')),
  severity int check (severity >= 1 and severity <= 5),
  status text default 'verified'
);

-- Enable Row Level Security (RLS)
alter table public.events enable row level security;

-- Policy: Allow public read access
create policy "Public events are viewable by everyone"
  on public.events for select
  using (true);

-- Policy: Allow authenticated insert (service role or admin)
create policy "Service role can insert events"
  on public.events for insert
  
-- Enable pg_net for HTTP requests
create extension if not exists pg_net;

-- Enable pg_cron for scheduling
create extension if not exists pg_cron;

-- Enable Supabase Vault for secret storage
create extension if not exists vault with schema vault;

-- INSTRUCTIONS TO SET SECRETS (Run these once in your SQL Editor):
-- insert into vault.secrets (name, secret) values ('edge_function_url', 'https://<project-ref>.supabase.co/functions/v1/ingest-events');
-- insert into vault.secrets (name, secret) values ('edge_function_anon_key', '<your-anon-key>');
select vault.create_secret('https://ygddvnfrahadyxbylwvj.supabase.co/functions/v1/ingest-events', 'ingest_function_url');
-- Schedule the ingestion function to run every day at 20:00 using Vault secrets
select cron.schedule(
  'ingest-daily-20h',
  '0 20 * * *',
  $$
  select
    net.http_post(
        url:=(select decrypted_secret from vault.decrypted_secrets where name = 'ingest_function_url' limit 1),
        headers:=jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'publishable_key' limit 1)
        )
    ) as request_id;
  $$
);
