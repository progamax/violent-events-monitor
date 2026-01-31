
import dotenv from 'dotenv';
import path from 'path';
import { Ingestor } from '../src/lib/ingestor';

// Load .env from the scripts directory
dotenv.config({ path: path.resolve(process.cwd(), 'scripts/.env') });

async function main() {
  const config = {
    supabaseUrl: process.env.VITE_SUPABASE_URL || '',
    supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY || '',
    geminiApiKey: process.env.GEMINI_API_KEY || ''
  };

  if (!config.supabaseUrl || !config.supabaseServiceKey || !config.geminiApiKey) {
    console.error('Error: Missing VITE_SUPABASE_URL, SUPABASE_SERVICE_KEY, or GEMINI_API_KEY in .env');
    process.exit(1);
  }

  const ingestor = new Ingestor(config);
  await ingestor.run(5);
}

main().catch(console.error);
