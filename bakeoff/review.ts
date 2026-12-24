import { join } from "node:path";
import express from "express";
import { config as generateConfig } from "../api/generate.js";
import { IMAGE_CASES, STORY_CASES } from "./cases.js";
import { IMAGE_MODELS, TEXT_MODELS } from "./models.js";
import {
  allJobs,
  BAKEOFF_DIR,
  readFailure,
  readResult,
  readVerdicts,
  RESULTS_DIR,
  saveVerdict,
  type Verdict,
} from "./store.js";

const CHOICES: unknown[] = ["keep", "maybe", "no", null];

function reviewData() {
  return {
    models: { text: TEXT_MODELS, image: IMAGE_MODELS },
    cases: { text: STORY_CASES, image: IMAGE_CASES },
    outputs: allJobs().map((job) => ({
      kind: job.kind,
      key: job.key,
      model: job.model.id,
      caseId: job.caseId,
      scene: job.kind === "image" ? job.scene : 0,
      result: readResult(job.key),
      failure: readFailure(job.key),
    })),
    verdicts: readVerdicts(),
    appTimeLimitMs: generateConfig.maxDuration * 1000,
  };
}

export function startReview(port: number) {
  const app = express();
  app.use(express.json());
  app.get("/", (_req, res) => res.sendFile(join(BAKEOFF_DIR, "review.html")));
  app.use("/results", express.static(RESULTS_DIR));
  app.get("/data", (_req, res) => {
    res.json(reviewData());
  });
  app.post("/verdict", (req, res) => {
    const { model, choice, note, basedOn } = req.body as Partial<Verdict> & {
      model?: string;
    };
    const known = [...TEXT_MODELS, ...IMAGE_MODELS].some(
      (item) => item.id === model
    );
    if (
      !model ||
      !known ||
      !CHOICES.includes(choice) ||
      typeof note !== "string" ||
      !Array.isArray(basedOn)
    ) {
      res.status(400).json({ error: "Invalid verdict" });
      return;
    }
    const verdict: Verdict = {
      choice: choice ?? null,
      note,
      updatedAt: new Date().toISOString(),
      basedOn: basedOn.map(String),
    };
    saveVerdict(model, verdict);
    res.json(verdict);
  });
  // Local only: this machine, not the network.
  app
    .listen(port, "127.0.0.1", () => {
      console.log(`Review page: http://localhost:${port}  (Ctrl+C to stop)`);
    })
    .on("error", (error) => {
      console.error(`Could not start the review page: ${error.message}`);
      process.exitCode = 1;
    });
}
