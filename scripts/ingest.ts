
import { createClient } from '@supabase/supabase-js';

// Configuration
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY; // Requires Service Role Key for writing

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Error: Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_KEY in .env');
  console.log('Please create a .env file with your Supabase credentials.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Mock Data Feed (Simulated RSS or API response)
const rawFeed = [
  {
    text: "ALERTE: Des violences urbaines signalées ce soir à Marseille près du Vieux-Port. Plusieurs poubelles incendiées et vitrines brisées.",
    source: "Twitter @AlerteFrance",
    url: "https://twitter.com/example/1",
    date: new Date().toISOString()
  },
  {
    text: "Grande manifestation pacifique prévue demain à Paris Bastille, mais risques de débordements en fin de cortège selon la préfecture.",
    source: "Le Monde",
    url: "https://lemonde.fr/example",
    date: new Date().toISOString()
  }
];

// Mock LLM Analysis Function
// In a real scenario, this would call OpenAI/Gemini API
async function analyzeWithAI(text: string) {
  console.log(`🤖 Analyzing text with AI: "${text.substring(0, 50)}..."`);
  
  // Simulation of AI latency
  await new Promise(resolve => setTimeout(resolve, 1000));

  if (text.includes("Marseille")) {
    return {
      title: "Violences Urbaines - Marseille",
      description: "Incendies de poubelles et dégradations de vitrines signalés.",
      category: 'Emeute',
      severity: 4,
      location_name: "Marseille, Vieux-Port",
      lat: 43.2951,
      lon: 5.3744
    };
  } else if (text.includes("Paris")) {
    return {
      title: "Risque de débordements - Manifestation",
      description: "Manifestation avec risque de tensions en fin de cortège.",
      category: 'Manifestation',
      severity: 2,
      location_name: "Paris, Place de la Bastille",
      lat: 48.8530,
      lon: 2.3690
    };
  }
  return null;
}

async function runIngestion() {
  console.log('🚀 Starting ingestion pipeline...');

  for (const item of rawFeed) {
    const analysis = await analyzeWithAI(item.text);
    
    if (analysis) {
        console.log(`✅ Event detected: ${analysis.title}`);
        
        const { error } = await supabase.from('events').insert({
            title: analysis.title,
            description: analysis.description,
            date: item.date,
            location_name: analysis.location_name,
            latitude: analysis.lat,
            longitude: analysis.lon,
            source_url: item.url,
            source_name: item.source,
            category: analysis.category,
            severity: analysis.severity,
            // PostGIS point format: POINT(lon lat)
            coordinates: `POINT(${analysis.lon} ${analysis.lat})`
        });

        if (error) {
            console.error('❌ Error inserting event:', error);
        } else {
            console.log('💾 Event saved to Supabase DB');
        }
    }
  }
  console.log('🏁 Ingestion complete.');
}

runIngestion();
