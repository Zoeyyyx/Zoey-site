import { ELEMENT_NODE, parse, type ElementNode } from "ultrahtml";
import { querySelectorAll } from "ultrahtml/selector";

// Keep the original main markup byte-for-byte, including inline whitespace.
export function sectionFromDocument(html: string, section: string) {
  const document = parse(html);
  function one(selector: string): ElementNode {
    const matches = querySelectorAll(document, selector);
    if (matches.length !== 1 || matches[0].type !== ELEMENT_NODE) throw Error(section + ": expected one " + selector);
    return matches[0];
  }
  const body = one("body");
  const page = body.attributes["data-page"];
  const active = body.attributes["data-nav-active"] ?? page;
  const shell = one(".page-shell").attributes.class;
  const main = one("main");
  const title = one("title").children[0]?.value;
  const description = one("meta[name=description]").attributes.content;
  if (!title || !description || !main.loc[1] || page !== (section === "post" ? "writing-article" : section)) {
    throw Error("Invalid section document: " + section);
  }
  const content = html.slice(main.loc[0].start, main.loc[1].end);
  return { page, active, shell, title, description, content };
}
