import type { Plugin } from "vite";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type Asset = {
  id: string;
  provider: string;
  type: string;
};

export default function materialInstallPlugin(): Plugin {
  const root = process.cwd();
  const catalogPath = resolve(root, "public/asset-catalog/unified.json");
  const polyhavenInstaller = resolve(root, "scripts/install-polyhaven-material.py");
  const ambientcgInstaller = resolve(root, "scripts/install-ambientcg-material.py");

  let installing = false;

  return {
    name: "techuvo-material-installer",

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url || "").split("?")[0];

        if (
          pathname !== "/api/materials/install" &&
          pathname !== "/techuvo-architect/api/materials/install"
        ) {
          return next();
        }
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");

        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: "POST required" }));
          return;
        }

        if (installing) {
          res.statusCode = 409;
          res.end(JSON.stringify({ error: "Another installation is running" }));
          return;
        }

        let body = "";

        req.on("data", chunk => {
          body += chunk.toString();

          if (body.length > 4096) {
            req.destroy();
          }
        });

        req.on("end", () => {
          let id: string;

          try {
            const payload = JSON.parse(body) as { assetId?: unknown };

            if (
              typeof payload.assetId !== "string" ||
              !/^(polyhaven|ambientcg):[A-Za-z0-9_-]+$/.test(payload.assetId)
            ) {
              throw new Error("Invalid material ID");
            }

            id = payload.assetId;
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "Invalid request" }));
            return;
          }

          let catalog: { assets: Asset[] };

          try {
            catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
          } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: "Catalog unavailable" }));
            return;
          }

          const asset = catalog.assets.find(
            item =>
              item.id === id &&
              item.provider === (id.startsWith("ambientcg:") ? "ambientCG" : "Poly Haven") &&
              item.type === "textures"
          );

          if (!asset) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: "Material not found" }));
            return;
          }

          installing = true;

          const child = spawn(
            "python3",
            [
              id.startsWith("ambientcg:") ? ambientcgInstaller : polyhavenInstaller,
              id.split(":")[1]
            ],
            { cwd: root, shell: false }
          );

          let output = "";

          child.stdout.on("data", chunk => {
            output = (output + chunk.toString()).slice(-5000);
          });

          child.stderr.on("data", chunk => {
            output = (output + chunk.toString()).slice(-5000);
          });

          let finished = false;

          const finish = (status: number, result: object) => {
            if (finished) return;
            finished = true;
            installing = false;
            res.statusCode = status;
            res.end(JSON.stringify(result));
          };

          child.on("error", error => {
            finish(500, { error: error.message });
          });

          child.on("close", code => {
            finish(code === 0 ? 200 : 500, {
              success: code === 0,
              assetId: id,
              output
            });
          });
        });
      });
    }
  };
}
