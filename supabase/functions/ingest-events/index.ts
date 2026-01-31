
import { Ingestor } from '../../../src/lib/ingestor.ts';

Deno.serve(async (req) => {
    const config = {
        supabaseUrl: Deno.env.get('VITE_SUPABASE_URL') || '',
        supabaseServiceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
        geminiApiKey: Deno.env.get('GEMINI_API_KEY') || ''
    };
    
    // Basic auth check using a shared secret if needed or verify header.
    // For now we assume the environment variables govern the internal logic safety.

    if (!config.supabaseUrl || !config.supabaseServiceKey || !config.geminiApiKey) {
        return new Response(JSON.stringify({ error: 'Missing environment variables' }), { 
            status: 500, 
            headers: { 'Content-Type': 'application/json' } 
        });
    }

    try {
        const ingestor = new Ingestor(config);
        // Limit to 3 for Edge Function to avoid timeouts
        const results = await ingestor.run(3);
        
        return new Response(JSON.stringify({ message: 'Ingestion complete', results }), {
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { 
            status: 500, 
            headers: { 'Content-Type': 'application/json' } 
        });
    }
});
