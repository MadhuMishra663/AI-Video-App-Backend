import axios from "axios";
import { exec } from "child_process";
import fs from "fs";
import path from "path";
import Replicate from "replicate";
import { writeFile } from "fs/promises";
import { v4 as uuidv4 } from "uuid";
import { fal } from "@fal-ai/client";


const PIXVERSE_API_KEY = process.env.PIXVERSE_API_KEY;
function cleanPrompt(story: string) {
  return story
    .replace(/["']/g, "")              // remove quotes
    .replace(/Visual Scene:?/gi, "")   // remove scene labels
    .replace(/\*\*.*?\*\*/g, "")       // markdown
    .replace(/\n+/g, " ")              // new lines
    .replace(/\s+/g, " ")              // extra spaces
    .trim()
    .slice(0, 800);
}
// ─────────────────────────────
// 1. CREATE VIDEO TASK
// ─────────────────────────────
const createPixverseTask = async (prompt: string) => {
  try {
    const res = await axios.post(
      "https://app-api.pixverse.ai/openapi/v2/video/text/generate",
      {
        aspect_ratio: "16:9",
        duration: 5,
        model: "v5.6",
        prompt: prompt.substring(0, 1200),
        quality: "720p",
        seed: 0
      },
      {
        headers: {
          "API-KEY": process.env.PIXVERSE_API_KEY!,
          "Ai-trace-id": uuidv4(),
          "Content-Type": "application/json"
        }
      }
    );

    return res.data;
  } catch (err: any) {
    console.error("❌ PixVerse CREATE ERROR:", {
      status: err?.response?.status,
      data: err?.response?.data,
      message: err.message
    });

    throw err;
  }
};

// ─────────────────────────────
// 2. CHECK STATUS
// ─────────────────────────────
const getPixverseTask = async (taskId: string) => {
  const res = await axios.get(
    `https://app-api.pixverse.ai/openapi/v2/video/status/${taskId}`,
    {
      headers: {
        "API-KEY": process.env.PIXVERSE_API_KEY!,
        "Ai-trace-id": uuidv4()
      }
    }
  );

  return res.data;
};

// ─────────────────────────────
// 3. MAIN FUNCTION (REPLACEMENT)
// ─────────────────────────────
export const generateVideo = async (
  prompt: string,
  index: number,
  outputDir: string
) => {
  console.log("🎬 Creating PixVerse video...");

  // ✅ STEP 1: CLEAN PROMPT (IMPORTANT FIX)
  const cleaned = cleanPrompt(prompt);
console.log("🧾 FINAL PROMPT:", prompt.substring(0, 200));
  // ✅ STEP 2: MAKE IT PIXVERSE-FRIENDLY
// const finalPrompt = `Cinematic animated scene, ultra realistic lighting, emotional storytelling, ${cleaned}`;
const finalPrompt =
  "A girl discovering an old black and white family video, emotional cinematic animation, soft lighting";
  const task = await createPixverseTask(finalPrompt);

  const taskId = task?.data?.task_id || task?.task_id;

  if (!taskId) {
    console.log("❌ Invalid response:", task);
    throw new Error("PixVerse: task_id not returned");
  }

  console.log("🟡 Task ID:", taskId);

  let videoUrl: string | null = null;
  const MAX_TRIES = 30;

  for (let i = 0; i < MAX_TRIES; i++) {
    const statusRes = await getPixverseTask(taskId);
    const data = statusRes?.data || statusRes;

    console.log(`⏳ Status (${i}):`, data?.status);

    if (data?.status === "completed") {
      videoUrl =
        data?.result?.video_url ||
        data?.video_url;
      break;
    }

    if (data?.status === "failed") {
      console.error("❌ PixVerse FAILED:", data);
      throw new Error("PixVerse video generation failed");
    }

    await new Promise((r) => setTimeout(r, 5000));
  }

  if (!videoUrl) {
    throw new Error("PixVerse timeout: video not ready");
  }

  console.log("✅ Video URL:", videoUrl);

  const videoRes = await axios.get(videoUrl, {
    responseType: "arraybuffer",
    timeout: 120000,
  });

  const filePath = path.join(outputDir, `scene-${index}.mp4`);

  await writeFile(filePath, Buffer.from(videoRes.data));

  return filePath;
};

// ─────────────────────────────
// SAFE LOOP
// ─────────────────────────────


const run = (cmd: string) =>
  new Promise((resolve, reject) => {
    exec(cmd, (error, stdout, stderr) => {
      if (error) {
        console.error("❌ FFmpeg ERROR:", stderr);
        return reject(error);
      }

      resolve(stdout);
    });
  });

export const generateAllClips = async (scenes: any[], outputDir: string) => {
  const clips: string[] = [];

  for (let i = 0; i < scenes.length; i++) {
    const imagePath = path.join(outputDir, `scene_${i}.jpg`);
    const audioPath = path.join(outputDir, `scene_${i}.mp3`);
    const videoPath = path.join(outputDir, `clip_${i}.mp4`);

    console.log(`🎬 Scene ${i}`);

    const cmd = `
ffmpeg -y -loop 1 -i "${imagePath}" -i "${audioPath}" \
-vf "scale=1080:1920,fps=30,format=yuv420p" \
-c:v libx264 -preset veryfast -t 5 \
-c:a aac -ar 44100 -shortest \
"${videoPath}"
`;

    await run(cmd);

    clips.push(videoPath);
  }

  return clips;
};

// ─────────────────────────────
// IMAGE DOWNLOAD FIX
// ─────────────────────────────
async function downloadImageWithRetry(
  url: string,
  savePath: string,
  retries: number
) {
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 60000,
      });

      fs.writeFileSync(savePath, Buffer.from(res.data));
      return;

    } catch (err) {
      console.log(`⚠️ retry image ${i}`);
      await sleep(2000 * i);
    }
  }

  throw new Error("Image failed");
}

// const run = (cmd: string) =>
//   new Promise((res, rej) =>
//     exec(cmd, (err, stdout, stderr) => {
//       console.log("🔥 FFMPEG CONCAT LOG:\n", stderr);
//       if (err) return rej(err);
//       res(true);
//     })
//   );

export const concatenateClips = async (
  clips: string[],
  outputDir: string,
  timestamp: string
) => {
  if (!clips.length) throw new Error("No clips to merge");

  const finalPath = path.join(outputDir, `final_${timestamp}.mp4`);

  const inputs = clips.map((c) => `-i "${c}"`).join(" ");

  const filter =
    clips.map((_, i) => `[${i}:v:0]`).join("") +
    `concat=n=${clips.length}:v=1:a=0[outv]`;

  const cmd = `ffmpeg -y ${inputs} -filter_complex "${filter}" -map "[outv]" -c:v libx264 "${finalPath}"`;

  await run(cmd);

  return finalPath;
};
// ─────────────────────────────
// FFMPEG FIX (IMPORTANT)
// ─────────────────────────────
function runFFmpeg(cmd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    exec(cmd, (err, _out, stderr) => {

      if (err) {
        console.log("❌ FFmpeg error:", stderr?.toString());
        return reject(err);
      }

      resolve();
    });
  });
}

function sleep(ms: number) {
  return new Promise(r => setTimeout(r, ms));
}