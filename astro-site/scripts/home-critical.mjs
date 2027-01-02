import { readFileSync, writeFileSync } from 'node:fs';
import postcss from 'postcss';

// Keep the first frame independent of stylesheet round trips. The full sheets
// still supply dynamic states, web fonts and content mounted after navigation.
export function inlineHomeStyles() {
  const file = 'dist/index.html';
  const html = readFileSync(file, 'utf8');
  const classes = new Set([...html.matchAll(/\bclass="([^"]+)"/g)]
    .flatMap(match => match[1].split(/\s+/)));
  const output = html.replace(/<link rel="stylesheet" href="([^"]+\.css(?:\?[^"]*)?)">/g, (link, href) => {
    const path = href.match(/\/((?:css|astro-static)\/[\w.-]+\.css)(?:\?|$)/)?.[1];
    if (!path) return link;
    const css = postcss.parse(readFileSync('dist/' + path, 'utf8'));
    css.walkComments(comment => comment.remove());
    css.walkAtRules(at => {
      if (at.name === 'font-face' && !at.toString().includes('url(')) return;
      if (!['media', 'supports', 'layer'].includes(at.name)) at.remove();
    });
    css.walkRules(rule => {
      // Keep a whole selector list if any branch can apply to static markup.
      if (rule.selectors.every(selector =>
        [...selector.matchAll(/\.([a-zA-Z_-][\w-]*)/g)].some(([, name]) => !classes.has(name))
      )) rule.remove();
    });
    css.walkAtRules(at => { if (!at.nodes?.length) at.remove(); });
    const firstPaint = css.toString().replace(/\n\s*/g, ' ')
      .replaceAll('../assets/', href.slice(0, href.indexOf(path)) + 'assets/');
    if (/<\/style/i.test(firstPaint)) throw Error('Invalid inline home styles');
    return '<style>' + firstPaint + '</style>' +
      link.replace('<link ', '<link media="print" onload="this.media=\'all\'" ') +
      '<noscript>' + link + '</noscript>';
  });
  if (output === html) throw Error('Missing home stylesheets');
  writeFileSync(file, output);
}
