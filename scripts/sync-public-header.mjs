import { readFileSync, writeFileSync } from "node:fs";
import { buildHeaderMarkup } from "../js/components/global-header.js";

const pages = ["index", "notes", "writing", "music", "gallery", "tools"];

for (const page of pages) {
  const file = new URL(`../${page}.html`, import.meta.url);
  const source = readFileSync(file, "utf8");
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const active = page === "index" ? "home" : page;
  const html = source.replace(
    /^( +)<header class="([^"]+)" aria-label="全站主导航">[\s\S]*?<\/header>/m,
    (_, indent, classes) => {
      const headerClasses = new Set([...classes.split(" "), "global-header"]);
      const markup = buildHeaderMarkup("./", active).trimEnd().replace(/^[ \t]+$/gm, "").replaceAll("\n", newline);
      return `${indent}<header class="${[...headerClasses].join(" ")}" aria-label="全站主导航">${markup}${newline}${indent}</header>`;
    }
  );
  writeFileSync(file, html);
}

