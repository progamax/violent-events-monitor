import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';
import Parser from 'rss-parser';

export interface IngestorConfig {
  supabaseUrl: string;
  supabaseServiceKey: string;
  // If provided, we use the key to create the client. If not, maybe we pass a client?
  // Let's stick effectively to the env vars injection style for simplicity.
  geminiApiKey: string;
}

export interface IngestionResult {
  status: 'success' | 'error' | 'skipped';
  title?: string;
  error?: any;
}

export class Ingestor {
  private supabase: SupabaseClient;
  private aiClient: GoogleGenAI;
  private parser: Parser;
  private searchQueries: string[];

  constructor(config: IngestorConfig) {
    if (!config.supabaseUrl || !config.supabaseServiceKey || !config.geminiApiKey) {
      throw new Error("Missing configuration: supabaseUrl, supabaseServiceKey, or geminiApiKey");
    }
    this.supabase = createClient(config.supabaseUrl, config.supabaseServiceKey);
    this.aiClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
    this.parser = new Parser();
    
    this.searchQueries = [
      "violences urbaines France",
      "émeutes France",
      "manifestation débordements France",
      "affrontements police France"
    ];
  }

  async fetchGoogleNewsRSS(query: string) {
    // Force Google News to return only articles from the last 48 hours (when:2d)
    const encodedQuery = encodeURIComponent(query + " when:2d");
    const url = `https://news.google.com/rss/search?q=${encodedQuery}&hl=fr&gl=FR&ceid=FR:fr`;

    try {
      console.log(`📡 Fetching RSS for: "${query}"`);
      const feed = await this.parser.parseURL(url);
      return feed.items;
    } catch (error) {
      console.error(`❌ Error fetching RSS for ${query}:`, error);
      return [];
    }
  }

  async analyzeWithGemini(text: string, sourceDate: string) {
    // Truncate text to avoid Huge input if RSS content is large (usually snippet is short)
    const safeText = text.substring(0, 1000);
    console.log(`🤖 Analyzing text with Gemini: "${safeText.substring(0, 50)}..."`);

    const schemaDescription = `
{
  "title": "Short title of the event",
  "description": "Brief description of what happened",
  "category": "One of: Emeute, Agression, Manifestation, Autre",
  "severity": number (1-5),
  "location_name": "City, Neighborhood (or just City). Must be geocodable.",
}
`;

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
      Ensure the location_name is a clean string suitable for a geocoding API (e.g. 'Lille' or 'Lille, Wazemmes'). Avoid vague descriptions.
      
      Return the result strictly as a JSON object matching this schema:
      ${schemaDescription}
      
      If the text does NOT contain a relevant, active, or recent violent event, return null.
      
      News Date: ${sourceDate}
      News Snippet:
      "${safeText}"
    `;

      const response = await this.aiClient.models.generateContent({
        model: 'gemma-3-27b-it',
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ]
      });

      const textResponse = response.text; // Property access as per SDK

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

  async geocodeLocation(locationName: string): Promise<{ lat: number, lon: number } | null> {
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locationName + ", France")}&format=json&limit=1`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'ViolentEventsMonitor/1.0 (violent.events.monitor@gmail.com)',
          'Referer': 'https://violent-events-monitor.vercel.app'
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

  async run(limitPerQuery: number = 5): Promise<IngestionResult[]> {
    console.log(`🚀 Starting ingestion pipeline (limit: ${limitPerQuery})...`);
    const results: IngestionResult[] = [];

    for (const query of this.searchQueries) {
      const articles = await this.fetchGoogleNewsRSS(query);
      console.log(`Found ${articles.length} articles for query "${query}"`);

      const recentArticles = articles.slice(0, limitPerQuery);

      for (const item of recentArticles) {
        const textToAnalyze = `${item.title}. ${item.contentSnippet || item.content || ''}`;
        const pubDate = item.pubDate || new Date().toISOString();
        
        const analysis = await this.analyzeWithGemini(textToAnalyze, pubDate);

        // Add a small delay regarding Nominatim usage policy (1 request per second max recommended)
        await new Promise(resolve => setTimeout(resolve, 1000));

        if (analysis) {
          console.log(`✅ Event detected: ${analysis.title} @ ${analysis.location_name}`);

          // Geocode the location
          const coords = await this.geocodeLocation(analysis.location_name);

          if (!coords) {
            console.warn(`⚠️ Could not geocode location: ${analysis.location_name}. Skipping.`);
            results.push({ status: 'skipped', title: analysis.title, error: 'Geocoding failed' });
            continue;
          }

          console.log(`📍 Geocoded: ${analysis.location_name} -> [${coords.lat}, ${coords.lon}]`);

          const { error } = await this.supabase.from('events').insert({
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
            results.push({ status: 'error', error });
          } else {
            console.log('💾 Event saved to Supabase DB');
            results.push({ status: 'success', title: analysis.title });
          }
        } else {
          console.log('   (Skipped: Irrelevant or no event detected)');
          results.push({ status: 'skipped' });
        }
      }
    }
    console.log('🏁 Ingestion complete.');
    return results;
  }
}
