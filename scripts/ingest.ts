
import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import Parser from 'rss-parser';

// Load .env from the scripts directory
dotenv.config({ path: path.resolve(process.cwd(), 'scripts/.env') });

// Configuration
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !GEMINI_API_KEY) {
  console.error('Error: Missing VITE_SUPABASE_URL, SUPABASE_SERVICE_KEY, or GEMINI_API_KEY in .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
const aiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
const parser = new Parser();

// Keywords to search in Google News
// We focus on events in France
const SEARCH_QUERIES = [
    "violences urbaines France",
    "émeutes France",
    "manifestation débordements France",
    "affrontements police France"
];

async function fetchGoogleNewsRSS(query: string) {
    // Force Google News to return only articles from the last 48 hours (when:2d)
    const encodedQuery = encodeURIComponent(query + " when:2d");
    const url = `https://news.google.com/rss/search?q=${encodedQuery}&hl=fr&gl=FR&ceid=FR:fr`;
    
    try {
        console.log(`📡 Fetching RSS for: "${query}"`);
        const feed = await parser.parseURL(url);
        return feed.items;
    } catch (error) {
        console.error(`❌ Error fetching RSS for ${query}:`, error);
        return [];
    }
}

// Schema for the expected JSON output
const schemaDescription = `
{
  "title": "Short title of the event",
  "description": "Brief description of what happened",
  "category": "One of: Emeute, Agression, Manifestation, Autre",
  "severity": number (1-5),
  "location_name": "City and specific place (e.g. 'Nanterre, Pablo Picasso', 'Marseille, Vieux-Port')",
}
`;

async function analyzeWithGemini(text: string, sourceDate: string) {
  // Truncate text to avoid Huge input if RSS content is large (usually snippet is short)
  const safeText = text.substring(0, 1000);
  console.log(`🤖 Analyzing text with Gemini: "${safeText.substring(0, 50)}..."`);
  
  try {
    const prompt = `
      Analyze the following news snippet to extract details about a violent event or public disturbance in France.
      CRITICAL: The event must be happening NOW or VERY RECENTLY (within the last 48 hours).
      
      STRICTLY EXCLUDE:
      - Legal proceedings (trials, verdicts, court cases, 'procès', 'condamnation', 'assises').
      - Administrative responses to past events (repairs, reconstruction, 'travaux', 'indemnisation').
      - Commemorations, anniversaries, or tributes ('hommage').
      - Opinion pieces or analysis of past waves of violence.
      - Vague fears of future violence without a specific active incident.

      If the text is about a trial regarding a past riot, return NULL.
      If the text is about repairing a building burnt last year, return NULL.
      If the location is generic (e.g. "France", "Banlieues"), return NULL. I need a specific City.
      
      Return the result strictly as a JSON object matching this schema:
      ${schemaDescription}
      
      If the text does NOT contain a relevant, active, or recent violent event, return null.
      
      News Date: ${sourceDate}
      News Snippet:
      "${safeText}"
    `;

    const response = await aiClient.models.generateContent({
      model: 'gemma-3-27b-it',
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }]
        }
      ]
    });
    
    const textResponse = response.text; 
    
    if (!textResponse) return null;

    // Clean up potential markdown code blocks in response
    const jsonString = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    
    if (jsonString === 'null') return null;

    return JSON.parse(jsonString);

  } catch (error) {
    console.warn("⚠️ Error analyzing with Gemini:", error);
    return null;
  }
}

async function geocodeLocation(locationName: string): Promise<{ lat: number, lon: number } | null> {
    try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locationName + ", France")}&format=json&limit=1`;
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'ViolentEventsMonitor/1.0 (contact@example.com)'
            }
        });

        if (!response.ok) {
           throw new Error(`Nominatim API Error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        
        if (data && data.length > 0) {
            return {
                lat: parseFloat(data[0].lat),
                lon: parseFloat(data[0].lon)
            };
        }
        return null;
    } catch (error) {
        console.error(`❌ Geocoding error for "${locationName}":`, error);
        return null;
    }
}

async function runIngestion() {
  console.log('🚀 Starting ingestion pipeline with Real RSS & Gemini...');

  for (const query of SEARCH_QUERIES) {
      const articles = await fetchGoogleNewsRSS(query);
      console.log(`Found ${articles.length} articles for query "${query}"`);

      // Limit to 5 per query to avoid burning quota during dev
      const recentArticles = articles.slice(0, 5); 

      for (const item of recentArticles) {
        const textToAnalyze = `${item.title}. ${item.contentSnippet || item.content || ''}`;
        const analysis = await analyzeWithGemini(textToAnalyze, item.pubDate || new Date().toISOString());
        
        // Add a small delay regarding Nominatim usage policy (1 request per second max recommended)
        await new Promise(resolve => setTimeout(resolve, 1000));

        if (analysis) {
            console.log(`✅ Event detected: ${analysis.title} @ ${analysis.location_name}`);
            
            // Geocode the location
            const coords = await geocodeLocation(analysis.location_name);
            
            if (!coords) {
                console.warn(`⚠️ Could not geocode location: ${analysis.location_name}. Skipping.`);
                continue;
            }

            console.log(`📍 Geocoded: ${analysis.location_name} -> [${coords.lat}, ${coords.lon}]`);

            // Check for potential duplicates (simple check by source_url or title similarity could act here)
            // For now, we trust Supabase constraints or just insert.
            
            const { error } = await supabase.from('events').insert({
                title: analysis.title,
                description: analysis.description,
                date: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
                location_name: analysis.location_name,
                latitude: coords.lat,
                longitude: coords.lon,
                source_url: item.link,
                source_name: item.source?.title || "Google News",
                category: analysis.category,
                severity: analysis.severity,
                // PostGIS point format: POINT(lon lat)
                coordinates: `POINT(${coords.lon} ${coords.lat})`
            });

            if (error) {
                console.error('❌ Error inserting event:', error);
            } else {
                console.log('💾 Event saved to Supabase DB');
            }
        } else {
            console.log('   (Skipped: Irrelevant or no event detected)');
        }
      }
  }
  console.log('🏁 Ingestion complete.');
}

runIngestion();
