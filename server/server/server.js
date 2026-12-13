const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const { GoogleGenAI } = require("@google/genai");

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey || apiKey === "YOUR_NEW_API_KEY") {
  console.error("Missing GEMINI_API_KEY. Add it to the .env file in the project root.");
}
const ai = new GoogleGenAI({ apiKey });

app.get("/api/health", (_req, res) => {
  res.json({ status: "StoryVerse backend is running" });
});

function parseJson(text) {
  const cleaned = String(text || "").replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  try { return JSON.parse(cleaned); }
  catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("Gemini returned an unreadable story format. Please try again.");
  }
}

app.post("/api/generate-story", async (req, res) => {
  try {
    if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY is missing in the root .env file." });
    const { idea, genre = "Fantasy", length = "Medium", languageMode = "single", singleLanguage = "English", selectedLanguages = [], titleIdea = "" } = req.body || {};
    if (!idea || !String(idea).trim()) return res.status(400).json({ error: "Please provide a story idea." });

    const languages = languageMode === "multiple" ? selectedLanguages : [singleLanguage];
    if (!Array.isArray(languages) || languages.length === 0) return res.status(400).json({ error: "Select at least one language." });
    if (languages.length > 5) return res.status(400).json({ error: "Please select no more than 5 languages per generation to avoid long waits and high API usage." });

    const prompt = `
You are StoryVerse AI, a professional multilingual storyteller and storyboard writer.
Create a ${length} ${genre} story based on this idea:
${idea}

Optional title preference: ${titleIdea || "Create a suitable title"}.

Create a separate complete story version for EACH of these languages: ${languages.join(", ")}.
IMPORTANT LANGUAGE RULE: For each version, write its title, story narration, scene titles, scene descriptions and dialogue entirely in that version's language. Do not mix languages. The imagePrompt must be in English for the image model.
Keep the SAME plot, characters, events and ending in every language version.
Create 4 to 6 scenes. Include enough detail for visual storytelling.
Create a character guide in English describing each main character's age range, face, hair, clothing, colors and distinctive features. Keep the character guide stable across scenes.
Return ONLY valid JSON in this exact shape:
{
 "characters": "English visual character guide",
 "storyVersions": [
  {
   "language": "language name",
   "title": "story title in that language",
   "story": "complete story in that language",
   "scenes": [
    {
     "sceneNumber": 1,
     "title": "scene title in that language",
     "description": "visual scene description in that language",
     "dialogue": "short dialogue in that language",
     "imagePrompt": "Detailed English image prompt. Describe the same character designs from the character guide, the specific action, setting, lighting, composition, and a polished cinematic storybook illustration style. 16:9 landscape. No text, no captions, no watermark."
    }
   ]
  }
 ]
}
`;
    const result = await ai.models.generateContent({
      model: process.env.STORY_MODEL || "gemini-3-flash-preview",
      contents: prompt,
      config: { responseMimeType: "application/json" }
    });
    const data = parseJson(result.text);
    if (!Array.isArray(data.storyVersions)) throw new Error("The generated response did not contain storyVersions.");
    res.json(data);
  } catch (error) {
    console.error("Story generation error:", error);
    res.status(500).json({ error: error.message || "Story generation failed. Check your Gemini API access and quota." });
  }
});

app.post("/api/generate-image", async (req, res) => {
  try {
    if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY is missing in the root .env file." });
    const { imagePrompt, characterGuide = "", genre = "Story", sceneTitle = "", sceneDescription = "" } = req.body || {};
    if (!imagePrompt) return res.status(400).json({ error: "Missing image prompt." });

    const prompt = `
Create ONE high-quality illustration for a ${genre} story.
Character consistency guide (follow carefully): ${characterGuide}
Scene title: ${sceneTitle}
Scene details: ${sceneDescription}
Visual direction: ${imagePrompt}
Keep all recurring characters visually consistent with the character guide: same face, hairstyle, hair color, age appearance, clothing, and accessories. Beautiful cinematic storybook illustration, expressive faces, polished composition, detailed environment, attractive lighting, landscape 16:9 framing. Do not include any written words, letters, subtitles, logos, borders or watermarks.
`;
    const result = await ai.models.generateContent({
      model: process.env.IMAGE_MODEL || "gemini-2.5-flash-image",
      contents: prompt
    });

    const parts = result.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(part => part.inlineData?.data);
    if (!imagePart) {
      const explanation = parts.map(part => part.text).filter(Boolean).join(" ");
      throw new Error(explanation || "The image model did not return an image. Check model availability and API quota.");
    }
    res.json({
      imageBase64: imagePart.inlineData.data,
      mimeType: imagePart.inlineData.mimeType || "image/png"
    });
  } catch (error) {
    console.error("Image generation error:", error);
    res.status(500).json({ error: error.message || "Image generation failed. Check your image model access and quota." });
  }
});

// In production, serve the built React app from the same Render web service.
const distPath = path.resolve(__dirname, "../dist");
if (process.env.NODE_ENV === "production") {
  app.use(express.static(distPath));
  app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => console.log(`StoryVerse backend listening on port ${PORT}`));
