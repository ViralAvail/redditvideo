import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Story } from '../types';

const getApiKey = (): string | undefined => {
  try {
    // @ts-ignore
    const key = process.env.API_KEY;
    if (!key || key === 'undefined' || key === 'null' || key.startsWith('YOUR_')) {
        return undefined;
    }
    return key;
  } catch {
    return undefined;
  }
};

const getClient = () => {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("API_KEY_MISSING");
  return new GoogleGenAI({ apiKey });
};

export const generateRedditStory = async (topic: string, maxDuration: number = 0): Promise<Story> => {
  try {
    const ai = getClient();
    
    const targetWords = maxDuration > 0 ? Math.floor(maxDuration * 2.5) : 150;
    const lengthConstraint = maxDuration > 0 
      ? `Keep the story length strictly under ${targetWords} words (approx ${maxDuration} seconds of video).` 
      : "Keep it under 150 words.";

    const systemInstruction = `
      You are a viral content scriptwriter. 
      Write a fake but realistic, engaging Reddit story based on the user's topic. 
      It should be suitable for a short-form video (TikTok/Shorts).
      ${lengthConstraint}
      Return ONLY valid JSON.
    `;

    const prompt = `Topic: ${topic || "A random funny mistake"}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "Catchy Reddit post title" },
            subreddit: { type: Type.STRING, description: "The subreddit, e.g., r/tifu" },
            author: { type: Type.STRING, description: "A fake reddit username" },
            content: { type: Type.STRING, description: "The body of the story." },
          },
          required: ["title", "subreddit", "author", "content"],
        },
      },
    });

    if (response.text) {
      return JSON.parse(response.text) as Story;
    }
    throw new Error("No text returned from Gemini");

  } catch (error: any) {
    console.warn("Gemini Story Generation Failed:", error);
    if (error.message === "API_KEY_MISSING") throw error;
    throw new Error("GEMINI_API_ERROR"); 
  }
};

export const generateSpeech = async (text: string, voiceName: string = 'Puck'): Promise<string> => {
  try {
    const ai = getClient();
    
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (base64Audio) {
      return base64Audio;
    }
    throw new Error("No audio data returned");

  } catch (error: any) {
    console.error("Gemini TTS Failed:", error);
    if (error.message === "API_KEY_MISSING") throw error;
    throw new Error("GEMINI_TTS_ERROR");
  }
};