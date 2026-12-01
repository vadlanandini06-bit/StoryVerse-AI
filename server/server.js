import path from 'path';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import voiceRoutes from './voice.js';
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use('/api', voiceRoutes);

const PORT = process.env.PORT || 5000;
const STORY_MODEL = process.env.STORY_MODEL || 'gemini-3.5-flash-lite';

const apiKey = process.env.GEMINI_API_KEY;
const hordeKey = process.env.HORDE_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const HORDE_URL = 'https://aihorde.net/api';
const CLIENT_AGENT = 'StoryVerseAI:1.0:local-development';

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    apiKeyConfigured: Boolean(apiKey),
    hordeConfigured: Boolean(hordeKey),
    storyModel: STORY_MODEL,
    imageProvider: 'AI Horde'
  });
});

function extractJson(text) {
  const cleaned = text
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');

  if (start === -1 || end === -1) {
    throw new Error('Gemini did not return valid JSON.');
  }

  return JSON.parse(cleaned.slice(start, end + 1));
}

app.post('/api/generate-story', async (req, res) => {
  try {
    if (!ai) {
      return res.status(500).json({
        error: 'Gemini API key is missing. Add it to the root .env file.'
      });
    }

    const {
      idea,
      genre,
      languages = ['English'],
      length = 'Medium',
      title = ''
    } = req.body;

    if (!idea || !idea.trim()) {
      return res.status(400).json({
        error: 'Please enter a story idea.'
      });
    }

    if (!Array.isArray(languages) || languages.length === 0) {
      return res.status(400).json({
        error: 'Select at least one language.'
      });
    }

    const safeLanguages = languages.slice(0, 5);

    const prompt = `
You are an expert children's and family story author.

Create a beautiful, original, emotionally engaging illustrated story.

STORY IDEA: ${idea}
GENRE: ${genre || 'Fantasy'}
REQUESTED TITLE: ${title || 'Choose a beautiful title'}
LENGTH: ${length}
LANGUAGES: ${safeLanguages.join(', ')}

Return ONLY valid JSON. No Markdown fences and no extra explanation.

Create a separate complete story for EVERY requested language.
Keep the same plot, characters, events and ending across all language versions.
Translate naturally. Do not leave narration or dialogue in English when another
language is requested. Keep the title, scene titles, narration and dialogue
in the requested language. Image prompts must be in English.

Each version must contain:
- language
- title
- summary
- characterGuide
- scenes: exactly 5 scenes

Each scene must contain:
- sceneNumber
- sceneTitle
- narration
- dialogue
- imagePrompt

The characterGuide must describe each character's age range, face, hair,
clothing, colors and distinctive features. Repeat the relevant character
appearance details in every imagePrompt so the illustrations are as consistent
as possible.

Make the story coherent, family-friendly, vivid and meaningful.

JSON structure:
{
  "storyVersions": [
    {
      "language": "English",
      "title": "Story title",
      "summary": "Short summary",
      "characterGuide": "Character appearance details",
      "scenes": [
        {
          "sceneNumber": 1,
          "sceneTitle": "Scene title",
          "narration": "Narration",
          "dialogue": "Dialogue",
          "imagePrompt": "Detailed visual prompt in English"
        }
      ]
    }
  ]
}
`;

    const response = await ai.models.generateContent({
      model: STORY_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.85
      }
    });

    const result = extractJson(response.text || '');

    if (!Array.isArray(result.storyVersions)) {
      throw new Error('The story response did not contain story versions.');
    }

    res.json(result);
  } catch (error) {
    console.error('Story generation error:', error);
    res.status(500).json({
      error: error.message || 'Story generation failed.'
    });
  }
});

async function hordeRequest(path, options = {}) {
  const response = await fetch(`${HORDE_URL}${path}`, {
    ...options,
    headers: {
      apikey: hordeKey,
      'Client-Agent': CLIENT_AGENT,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `AI Horde request failed (${response.status}).`
    );
  }

  return data;
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

app.post('/api/generate-image', async (req, res) => {
  try {
    if (!hordeKey) {
      return res.status(500).json({
        error: 'AI Horde key is missing. Add HORDE_API_KEY to your root .env file.'
      });
    }

    const { prompt, characterGuide = '' } = req.body;

    if (!prompt) {
      return res.status(400).json({
        error: 'Image prompt is missing.'
      });
    }

    const imagePrompt = `
Beautiful traditional hand-painted fairy-tale storybook illustration.
Soft watercolor and gouache texture, warm antique parchment atmosphere,
rich but gentle colors, detailed background, cinematic composition.
No text, no captions, no letters, no watermarks.

CHARACTER REFERENCE:
${characterGuide}

SCENE:
${prompt}

Keep the characters' faces, hairstyles, clothing and colors consistent
with the character reference.
`;

    console.log('Submitting image request to AI Horde...');

    const submitted = await hordeRequest('/v2/generate/async', {
      method: 'POST',
      body: JSON.stringify({
        prompt: imagePrompt,
        params: {
          width: 512,
          height: 512,
          steps: 20,
          n: 1,
          cfg_scale: 7
        },
        nsfw: false,
        censor_nsfw: true,
        r2: true,
        shared: false
      })
    });

    if (!submitted.id) {
      throw new Error('AI Horde did not return an image request ID.');
    }

    const requestId = submitted.id;
    console.log(`AI Horde request submitted: ${requestId}`);

    let completed = false;

    // Check the queue every 5 seconds, for up to 10 minutes.
    for (let attempt = 0; attempt < 120; attempt++) {
      await wait(5000);

      const progress = await hordeRequest(
        `/v2/generate/check/${requestId}`
      );

      console.log(
        `Image progress: ${progress.finished || 0} finished, ` +
        `${progress.waiting || 0} waiting, ` +
        `${progress.processing || 0} processing`
      );

      if (progress.faulted) {
        throw new Error('AI Horde could not complete this image request.');
      }

      if (progress.done || (progress.finished || 0) >= 1) {
        completed = true;
        break;
      }
    }

    if (!completed) {
      throw new Error(
        'The image is taking too long. Please try generating this scene again later.'
      );
    }

    const result = await hordeRequest(
      `/v2/generate/status/${requestId}`
    );

    const generatedImage = result.generations?.[0]?.img;

    if (!generatedImage) {
      throw new Error('AI Horde finished but returned no image.');
    }

    let imageData;

    if (generatedImage.startsWith('data:image/')) {
      imageData = generatedImage;
    } else if (/^https?:\/\//i.test(generatedImage)) {
      const imageResponse = await fetch(generatedImage);

      if (!imageResponse.ok) {
        throw new Error('Could not download the generated image.');
      }

      const contentType =
        imageResponse.headers.get('content-type') || 'image/png';

      if (!contentType.startsWith('image/')) {
        throw new Error('AI Horde returned an invalid image file.');
      }

      const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());
      imageData =
        `data:${contentType};base64,${imageBuffer.toString('base64')}`;
    } else {
      throw new Error('AI Horde returned an unsupported image format.');
    }

    console.log('Story scene image generated successfully.');

    res.json({ image: imageData });

  } catch (error) {
    console.error('AI Horde image generation error:', error);

    res.status(500).json({
      error: error.message || 'Image generation failed. Please try again.'
    });
  }
});
app.use(express.static(path.resolve('dist')));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }

  res.sendFile(path.resolve('dist', 'index.html'));
});
app.listen(PORT, '0.0.0.0', () => {
  console.log(`StoryVerse backend running at http://127.0.0.1:${PORT}`);
  console.log(`Story model: ${STORY_MODEL}`);
  console.log('Image provider: AI Horde');
  console.log(`Gemini key configured: ${Boolean(apiKey)}`);
  console.log(`AI Horde key configured: ${Boolean(hordeKey)}`);
});
