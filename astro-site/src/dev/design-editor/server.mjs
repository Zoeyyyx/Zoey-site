import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { check } from "./schema.mjs";
const file = (name) => new URL(name, import.meta.url);
const current = file("../../design/home-layout.json");
const read = (url) => readFileSync(url, "utf8");
export function designServer() {
  return {
    name: "zoey-design",
    apply: "serve",
    configureServer(server) {
      const base = server.config.base.replace(/\/?$/, "/");
      server.middlewares.use(async (req, res, next) => {
        const url = new URL("http://localhost" + req.url);
        const shell =
          [base, base.slice(0, -1)].includes(url.pathname) &&
          url.searchParams.get("design") === "1";
        const path = url.pathname.slice(base.length);
        if (
          !shell &&
          (!url.pathname.startsWith(base) || !path.startsWith("__design/"))
        )
          return next();
        const fail = (status) => {
          res.statusCode = status;
          res.end();
        };
        const host = req.headers.host;
        if (
          !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
            req.socket.remoteAddress,
          ) ||
          !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
        )
          return fail(403);
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Frame-Options", "SAMEORIGIN");
        if (req.method === "GET") {
          if (shell) {
            res.setHeader("Content-Type", "text/html;charset=utf-8");
            return res.end(
              read(file("shell.txt")).replace(
                "<head>",
                '<head><base href="' + base + '">',
              ),
            );
          }
          const name = path.slice(9);
          if (name === "defaults") {
            res.setHeader("Content-Type", "application/json");
            return res.end(
              read(file("../../design/home-layout.defaults.json")),
            );
          }
          if (!["editor.js", "schema.mjs", "editor.css"].includes(name))
            return fail(404);
          res.setHeader(
            "Content-Type",
            name.endsWith(".css")
              ? "text/css"
              : "text/javascript;charset=utf-8",
          );
          return res.end(read(file(name)));
        }
        if (
          path !== "__design/apply" ||
          req.method !== "POST" ||
          req.headers.origin !== "http://" + host ||
          req.headers["content-type"] !== "application/json" ||
          req.headers["x-zoey"] !== "layout"
        )
          return fail(403);
        try {
          let body = "";
          for await (const part of req) {
            body += part;
            if (body.length > 65536) return fail(413);
          }
          const value = check(JSON.parse(body));
          writeFileSync(
            file("../../design/home-layout.previous.json"),
            read(current),
          );
          const tmp = file("../../design/home-layout.tmp");
          writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n");
          renameSync(tmp, current);
          res.end("ok");
        } catch {
          fail(400);
        }
      });
    },
  };
}
