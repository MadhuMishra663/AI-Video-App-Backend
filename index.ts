import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

import { generateInput } from "./src/services/story";
import { generateScenes } from "./src/services/ai";
import { concatenateClips, generateVideo } from "./src/services/video";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ✅ correct outputs path
const OUTPUT_DIR = path.join(process.cwd(), "outputs");

// ✅ static serve FIX (IMPORTANT)
app.use("/outputs", express.static(OUTPUT_DIR));

// ─────────────────────────────
// GENERATE ROUTE
// ─────────────────────────────
app.post("/generate", async (req, res) => {
    console.log("🔥 /generate HIT");
  try {
    console.log("📩 REQUEST BODY:", req.body);

    const { story } = req.body;

    if (!story) {
      return res.status(400).json({
        success: false,
        error: "Story is required",
      });
    }

    const outputDir = path.join(process.cwd(), "outputs");

    console.log("🚀 Calling generateVideo...");

    const result = await generateVideo(story, 0, outputDir);

    console.log("✅ VIDEO RESULT:", result);

    return res.json({
      success: true,
      result: result || null,
    });

  } catch (err: any) {
    console.error("🔥 FULL BACKEND ERROR:");
    console.error(err);
    console.error(err?.response?.data || "No response data");

    return res.status(500).json({
      success: false,
      error: err?.message,
      stack: err?.stack,
      extra: err?.response?.data,
    });
  }
});

// ─────────────────────────────
// START SERVER
// ─────────────────────────────
app.listen(3000, () => {
  console.log("🚀 Server running on http://localhost:3000");
});
process.on("uncaughtException", (err) => {
  console.error("💥 UNCAUGHT EXCEPTION:", err);
});

process.on("unhandledRejection", (err) => {
  console.error("💥 UNHANDLED PROMISE:", err);
});