
export interface ViolenceEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  location_name: string;
  latitude: number;
  longitude: number;
  source_url: string;
  source_name: string;
  category: 'Emeute' | 'Agression' | 'Manifestation' | 'Autre';
  severity: 1 | 2 | 3 | 4 | 5;
}
