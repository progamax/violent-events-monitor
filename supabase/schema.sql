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
  with check (true);
