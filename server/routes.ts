import type { Express } from "express";
import { createServer, type Server } from "http";
import fs from "fs";
import path from "path";

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/llms.txt", (_req, res) => {
    const llmsPath = path.resolve(import.meta.dirname, "..", "client", "public", "llms.txt");
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send(fs.readFileSync(llmsPath, "utf-8"));
  });
  return createServer(app);
}
