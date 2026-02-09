
import { Lead, UserPreferences } from "../types";

/**
 * LOCAL AI CONFIGURATION
 */
const getSystemConfig = () => {
  const saved = localStorage.getItem('system_settings');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error("Settings parse error", e);
    }
  }
  return {
    serverUrl: "http://192.168.0.103:7860",
    textModel: "google/gemma-3-4b",
    visionModel: "google/gemma-3-4b"
  };
};

/**
 * HELPER: Aggressively extracts JSON from a string
 */
function extractJSON(str: string) {
  if (!str) return null;
  let cleaned = str.trim();
  
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    const markdownMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (markdownMatch && markdownMatch[1]) {
      try { return JSON.parse(markdownMatch[1].trim()); } catch (e2) {}
    }
    const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
      try { return JSON.parse(arrayMatch[0]); } catch (e3) {}
    }
    const objectMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      try { return JSON.parse(objectMatch[0]); } catch (e4) {}
    }
  }
  return null;
}

/**
 * Generic caller for local OpenAI-compatible API
 */
async function callLocalAI(messages: any[], taskType: 'text' | 'vision' = 'text') {
  const config = getSystemConfig();
  const baseUrl = config.serverUrl.replace(/\/$/, '');
  const url = `${baseUrl}/v1/chat/completions`;

  const modelToUse = taskType === 'vision' ? config.visionModel : config.textModel;

  const payload: any = {
    model: modelToUse,
    messages: messages,
    temperature: 0.1,
    max_tokens: 2000
  };

  (window as any).lastAIPayload = payload;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: "Unknown Server Error" }));
      const msg = errorData?.error?.message || errorData?.error || JSON.stringify(errorData) || response.statusText;
      throw new Error(`Server ${response.status}: ${msg}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";
    
    (window as any).lastAIResponse = content;
    
    return content;
  } catch (error: any) {
    console.error(`[Local AI] ${taskType.toUpperCase()} Request Failed:`, error);
    throw error;
  }
}

/**
 * Scrapes web leads using the Local LLM.
 */
export const scrapeWebLeads = async (query: string, prefs?: UserPreferences): Promise<Lead[]> => {
  const industries = prefs?.industries.join(', ') || "Business";
  const location = prefs?.targetLocation || "Global";

  const prompt = `Task: Generate a raw JSON array of 10 lead records for the query: "${query}".
Location context: ${location}
Focus industries: ${industries}

Rules:
1. Output ONLY a valid JSON array. 
2. No conversational text.
3. Each object must have: name, email, phone, address, website, industry, notes.`;

  try {
    const content = await callLocalAI([
      { role: "system", content: "You are a JSON-only data generator. You never speak, you only output JSON arrays." },
      { role: "user", content: prompt }
    ], 'text');

    const data = extractJSON(content);
    const leadsArray = Array.isArray(data) ? data : (data?.leads || []);

    if (!leadsArray.length) return [];

    return leadsArray.map((item: any) => ({
      ...item,
      id: crypto.randomUUID(),
      source: 'web',
      name: item.name || "Unnamed Entity",
      industry: item.industry || industries.split(',')[0],
      extractedAt: new Date().toISOString(),
      avatarUrl: `https://picsum.photos/seed/${encodeURIComponent(item.name || Math.random().toString())}/200`
    }));
  } catch (error) {
    throw error;
  }
};

/**
 * Extracts lead data from business card images using Local Vision LLM.
 */
export const extractFromImage = async (base64Data: string, mimeType: string, prefs?: UserPreferences): Promise<Lead | null> => {
  const industries = prefs?.industries.join(', ') || "General";

  // Ensure base64 is clean (some local servers fail if it has newlines or is double-encoded)
  const cleanBase64 = base64Data.replace(/\s/g, '');
  const dataUrl = `data:${mimeType};base64,${cleanBase64}`;

  const messages = [
    {
      role: "user",
      content: [
        { 
          type: "text", 
          text: `Extract business card details into a JSON object with fields: name, email, phone, address, website, industry (from: ${industries}), notes. Only return JSON.` 
        },
        {
          type: "image_url",
          image_url: { 
            url: dataUrl 
          }
        }
      ]
    }
  ];

  try {
    const content = await callLocalAI(messages, 'vision');
    const item = extractJSON(content);
    
    if (!item) return null;

    return {
      ...item,
      id: crypto.randomUUID(),
      source: 'card',
      name: item.name || "Scanned Lead",
      industry: item.industry || "General",
      extractedAt: new Date().toISOString(),
      avatarUrl: `https://picsum.photos/seed/${encodeURIComponent(item.name || 'card')}/200`
    };
  } catch (error) {
    console.error("Vision Error:", error);
    throw error;
  }
};
