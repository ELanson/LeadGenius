
import { GoogleGenAI, Type } from "@google/genai";
import { Lead, UserPreferences } from "../types";

/**
 * GEMINI API CONFIGURATION
 * The application uses Gemini 3 Flash for optimized lead extraction and discovery.
 * API Key is retrieved from environment variables.
 */
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Scrapes web leads using Gemini 3 Flash with Google Search grounding.
 */
export const scrapeWebLeads = async (query: string, prefs?: UserPreferences): Promise<Lead[]> => {
  const searchLocation = prefs?.targetLocation ? ` in ${prefs.targetLocation}` : "";
  const categories = prefs?.industries.join(', ') || "Business";

  // Using gemini-3-flash-preview for intelligence-driven discovery
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Find 10 realistic business leads for the search: "${query}${searchLocation}". 
               Target industry categories: ${categories}. 
               Return a JSON array of objects with these keys: 
               name, email, phone, address, website, industry, notes.`,
    config: {
      // Enable Google Search grounding for real-time web data discovery
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            email: { type: Type.STRING },
            phone: { type: Type.STRING },
            address: { type: Type.STRING },
            website: { type: Type.STRING },
            industry: { type: Type.STRING },
            notes: { type: Type.STRING },
          },
          required: ["name", "industry"],
        },
      },
    },
  });

  try {
    const text = response.text || "[]";
    const data = JSON.parse(text);
    
    // Extract grounding URLs to comply with attribution requirements
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sourceLinks = groundingChunks
      .map(chunk => chunk.web?.uri)
      .filter(Boolean) as string[];

    return data.map((item: any) => ({
      ...item,
      id: crypto.randomUUID(),
      source: 'web',
      extractedAt: new Date().toISOString(),
      // Include search sources in the notes if available
      notes: `${item.notes || ''}${sourceLinks.length > 0 ? `\n\nVerified Sources:\n${sourceLinks.join('\n')}` : ''}`.trim(),
      avatarUrl: `https://picsum.photos/seed/${encodeURIComponent(item.name || 'lead')}/200`
    }));
  } catch (error) {
    console.error("Gemini Scrape Error:", error);
    return [];
  }
};

/**
 * Extracts lead data from business card images using Gemini 3 Flash Vision.
 */
export const extractFromImage = async (base64Data: string, mimeType: string, prefs?: UserPreferences): Promise<Lead | null> => {
  const categories = prefs?.industries.join(', ') || "General";

  const imagePart = {
    inlineData: {
      data: base64Data,
      mimeType: mimeType,
    },
  };

  const textPart = {
    text: `Perform high-precision OCR and entity extraction on this business card image. 
           Classify the business into one of these industries: ${categories}.
           Return a JSON object containing: name, email, phone, address, website, industry, and a brief note about the card's content.`,
  };

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts: [imagePart, textPart] },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          email: { type: Type.STRING },
          phone: { type: Type.STRING },
          address: { type: Type.STRING },
          website: { type: Type.STRING },
          industry: { type: Type.STRING },
          notes: { type: Type.STRING },
        },
        required: ["name"],
      },
    },
  });

  try {
    const text = response.text || "{}";
    const item = JSON.parse(text);
    
    if (!item || !item.name) return null;

    return {
      ...item,
      id: crypto.randomUUID(),
      source: 'card',
      extractedAt: new Date().toISOString(),
      avatarUrl: `https://picsum.photos/seed/${encodeURIComponent(item.name)}/200`
    };
  } catch (error) {
    console.error("Gemini Vision OCR Error:", error);
    return null;
  }
};
