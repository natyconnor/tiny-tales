import express from "express";
import cors from "cors";
import generateHandler from "./api/generate";
import imageHandler from "./api/image";
import modelsHandler from "./api/models";
import budgetHandler from "./api/budget";
import ideaHandler from "./api/idea";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const app = express();
const PORT = process.env.API_PORT || 3001;
type VercelHandler = (
  req: Parameters<typeof generateHandler>[0],
  res: Parameters<typeof generateHandler>[1]
) => Promise<void> | void;

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json());

const parseCookies = (
  cookieHeader: string | string[] | undefined
): Record<string, string> => {
  if (!cookieHeader) return {};
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join(";") : cookieHeader;

  return raw.split(";").reduce<Record<string, string>>((acc, entry) => {
    const separatorIndex = entry.indexOf("=");
    if (separatorIndex <= 0) return acc;

    const name = entry.slice(0, separatorIndex).trim();
    const value = entry.slice(separatorIndex + 1).trim();
    if (!name) return acc;

    try {
      acc[name] = decodeURIComponent(value);
    } catch {
      acc[name] = value;
    }
    return acc;
  }, {});
};

const runVercelHandler = async (
  req: express.Request,
  res: express.Response,
  handler: VercelHandler
) => {
  const vercelReq = {
    method: req.method,
    url: req.url,
    headers: req.headers,
    query: (req.query || {}) as Record<string, string | string[]>,
    cookies: parseCookies(req.headers.cookie) as Record<string, string>,
    body: req.body,
  } as Parameters<typeof handler>[0];

  let statusCode = 200;
  const vercelRes = {
    status: (code: number) => {
      statusCode = code;
      res.status(code);
      return vercelRes;
    },
    json: (body: unknown) => {
      if (!res.headersSent) {
        res.status(statusCode);
        res.json(body);
      }
    },
    setHeader: (name: string, value: string | string[]) => {
      res.setHeader(name, value);
    },
    getHeader: (name: string) => {
      return res.getHeader(name);
    },
    end: (chunk?: unknown) => {
      if (!res.headersSent) {
        res.status(statusCode);
      }
      res.end(chunk);
    },
  } as Parameters<typeof handler>[1];

  try {
    await handler(vercelReq, vercelRes);
  } catch (error) {
    console.error("Error handling request:", error);
    if (!res.headersSent) {
      res.status(500).json({
        error: error instanceof Error ? error.message : "Internal server error",
      });
    }
  }
};

app.post("/api/generate", async (req, res) => {
  await runVercelHandler(req, res, generateHandler);
});

app.get("/api/models", async (req, res) => {
  await runVercelHandler(req, res, modelsHandler);
});

app.get("/api/image", async (req, res) => {
  await runVercelHandler(req, res, imageHandler);
});

app.get("/api/budget", async (req, res) => {
  await runVercelHandler(req, res, budgetHandler);
});

app.post("/api/idea", async (req, res) => {
  await runVercelHandler(req, res, ideaHandler);
});

app.listen(PORT, () => {
  console.log(`🚀 Local API server running on http://localhost:${PORT}`);
  console.log(`📡 API endpoint: http://localhost:${PORT}/api/generate`);
  console.log(`🧠 Model endpoint: http://localhost:${PORT}/api/models`);
  console.log(`🖼️  Image endpoint: http://localhost:${PORT}/api/image`);
  console.log(`💰 Budget endpoint: http://localhost:${PORT}/api/budget`);
  console.log(`💡 Idea endpoint: http://localhost:${PORT}/api/idea`);
  console.log(
    `🔑 AI_GATEWAY_API_KEY: ${
      process.env.AI_GATEWAY_API_KEY
        ? `${process.env.AI_GATEWAY_API_KEY.slice(0, 8)}...`
        : process.env.VERCEL_OIDC_TOKEN
          ? "OIDC token present"
          : "NOT SET"
    }`
  );
});
