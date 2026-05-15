import dotenv from "dotenv";
dotenv.config();
import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY!,
});

/**
 * Split a story into 3 cinematic, motion-rich scene descriptions
 * that are optimized for AI video generation (characters moving, actions happening).
 */
export async function generateScenes(story: string): Promise<any[]> {
  const res = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages: [
      {
        role: "user",
        content: `
You are a cinematic short video creator.

Break this story into EXACTLY 3 scenes.

Return JSON array of objects. Each object must have:
- text (what happens visually)
- imagePrompt (for AI image generation, cartoon style)
- narration (voiceover line)

Rules:
- Show ACTION (walking, smiling, running, etc.)
- Cartoon / Pixar style
- 1 short sentence each

Example:
[
{
"text": "Krishna runs playfully through the village",
"imagePrompt": "baby Krishna running in village, 3D cartoon, Pixar style",
"narration": "Little Krishna loved to play all day"
}
]

Story:
${story}
        `.trim(),
      },
    ],
    temperature: 0.7,
  });

  const text = res.choices[0]?.message?.content || "[]";

  let scenes;
  try {
    scenes = JSON.parse(text);
  } catch {
    console.warn("⚠️ JSON parse failed, using fallback");
    scenes = [
      {
        text: story,
        imagePrompt: `${story}, cartoon style`,
        narration: story,
      },
    ];
  }

  // ensure 3 scenes
  while (scenes.length < 3) {
    scenes.push({
      text: `${story} continuation`,
      imagePrompt: `${story}, cartoon continuation`,
      narration: story,
    });
  }

  return scenes.slice(0, 3);
}

function safeParse(text: string): string[] {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return [];
      }
    }
    return [];
  }
}
export async function generateStoryFromKeyword(keyword: string) {
  const prompt = `
You are a cinematic storyteller.

Create a short emotional viral story based on:
"${keyword}"

Rules:
- emotional
- visual scenes
- 4-6 lines max
- engaging hook first line
`;

  const story = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages: [{ role: "user", content: prompt }],
  });

  return story?.choices[0]?.message.content;
}
