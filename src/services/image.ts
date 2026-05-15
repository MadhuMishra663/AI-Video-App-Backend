import axios from "axios";
import fs from "fs";
import path from "path";


export async function generateImage(scene: any, i: number) {
  try {
    console.log("🎨 Generating image for:", scene.text);

    const prompt = `
${scene.imagePrompt},
3D cartoon character,
Pixar style,
animated,
expressive face,
cinematic lighting,
high quality
`;

    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      prompt
    )}`;

    const response = await axios.get(url, {
      responseType: "arraybuffer",
    });

    if (!fs.existsSync("outputs")) {
      fs.mkdirSync("outputs");
    }

    const filePath = path.join("outputs", `image${i}.jpg`);
    fs.writeFileSync(filePath, response.data);

    console.log("✅ Image saved:", filePath);

    return filePath;
  } catch (e: any) {
    console.error("❌ IMAGE ERROR:", e.message);
    throw new Error("Image generation failed");
  }
}
