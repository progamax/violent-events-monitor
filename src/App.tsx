
import { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Map } from './components/Map';
import type { ViolenceEvent } from './types';
import { supabase } from './lib/supabase';

function App() {
  const [events, setEvents] = useState<ViolenceEvent[]>([]);
  const [filteredEvents, setFilteredEvents] = useState<ViolenceEvent[]>([]);

  useEffect(() => {
    async function fetchEvents() {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('date', { ascending: false });
      if (error) {
        console.error('Error fetching events:', error);
      } else if (data) {
        // Cast data to fit our expected type (PostGIS point handling might need adjustment if raw return differs, but let's assume basic fields match)
        // For simple point columns, Supabase/Postgrest returns GeoJSON or similar depending on config. 
        // Our schema has 'latitude' and 'longitude' columns explicitly stored as float, so we use those.
        const typedData = data.map((item: any) => ({
          ...item,
          // Ensure dates are strings if they come back as such, usually they do from JSON
        })) as ViolenceEvent[];

        setEvents(typedData);
        setFilteredEvents(typedData);
      }
    }
    fetchEvents();
  }, []);

  const handleFilterChange = (category: string) => {
    if (category === 'All') {
      setFilteredEvents(events);
    } else {
      setFilteredEvents(events.filter(e => e.category === category));
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100">
      <Sidebar events={filteredEvents} onFilterChange={handleFilterChange} />
      <div className="flex-1 relative">
        <Map events={filteredEvents} />
      </div>
    </div>
  );
}

export default App;
