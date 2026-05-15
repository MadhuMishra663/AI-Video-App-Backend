import { exec } from "child_process";
import fs from "fs";
import path from "path";

export async function generateVoice(scene: any, i: number) {
  const filePath = path.join("outputs", `voice${i}.mp3`);
  const text = (scene.narration || scene.text).replace(/"/g, "");

  const cmd = `npx edge-tts --text "${text}" --voice en-IN-NeerjaNeural --write-media "${filePath}"`;

  await new Promise((resolve, reject) => {
    exec(cmd, (err) => {
      if (err) return reject(err);
      resolve(true);
    });
  });

  console.log("🔊 Voice generated:", filePath);
  return filePath;
}