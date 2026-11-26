const fs = require('fs');
const path = require('path');

const input = path.resolve(process.argv[2] || 'DOCUMENTATION.md');
const output = path.resolve(process.argv[3] || 'DOCUMENTATION.html');
const markdown = fs.readFileSync(input, 'utf8').replace(/\r\n/g, '\n');

const escape = (value) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function inline(value) {
  let html = escape(value);
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  return html;
}

function table(lines, start) {
  const rows = [];
  let index = start;
  while (index < lines.length && /^\|/.test(lines[index])) {
    const cells = lines[index].split('|').slice(1, -1).map((cell) => cell.trim());
    if (!cells.every((cell) => /^:?-{3,}:?$/.test(cell))) rows.push(cells);
    index++;
  }
  if (!rows.length) return { html: '', next: index };
  let html = '<table><thead><tr>' + rows[0].map((cell) => `<th>${inline(cell)}</th>`).join('') + '</tr></thead><tbody>';
  for (const row of rows.slice(1)) html += '<tr>' + row.map((cell) => `<td>${inline(cell)}</td>`).join('') + '</tr>';
  html += '</tbody></table>';
  return { html, next: index };
}

const lines = markdown.split('\n');
const body = [];
let inCode = false;
let codeLanguage = '';
let codeLines = [];
let paragraph = [];
let listType = null;

function flushParagraph() {
  if (paragraph.length) {
    body.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  }
}

function closeList() {
  if (listType) {
    body.push(`</${listType}>`);
    listType = null;
  }
}

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.startsWith('```')) {
    flushParagraph();
    closeList();
    if (!inCode) {
      inCode = true;
      codeLanguage = line.slice(3).trim();
      codeLines = [];
    } else {
      body.push(`<pre><code class="language-${escape(codeLanguage)}">${escape(codeLines.join('\n'))}</code></pre>`);
      inCode = false;
    }
    continue;
  }
  if (inCode) {
    codeLines.push(line);
    continue;
  }
  if (/^\|/.test(line) && i + 1 < lines.length && /^\|/.test(lines[i + 1])) {
    flushParagraph();
    closeList();
    const parsed = table(lines, i);
    body.push(parsed.html);
    i = parsed.next - 1;
    continue;
  }
  const heading = line.match(/^(#{1,6})\s+(.*)$/);
  if (heading) {
    flushParagraph();
    closeList();
    const level = heading[1].length;
    body.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    continue;
  }
  if (/^---+$/.test(line.trim())) {
    flushParagraph();
    closeList();
    body.push('<hr>');
    continue;
  }
  const list = line.match(/^\s*[-*]\s+(.*)$/);
  const numbered = line.match(/^\s*\d+\.\s+(.*)$/);
  if (list || numbered) {
    flushParagraph();
    const nextType = numbered ? 'ol' : 'ul';
    if (listType !== nextType) {
      closeList();
      listType = nextType;
      body.push(`<${listType}>`);
    }
    const value = (list || numbered)[1].replace(/^\[ \]\s*/, '☐ ').replace(/^\[x\]\s*/i, '☑ ');
    body.push(`<li>${inline(value)}</li>`);
    continue;
  }
  if (!line.trim()) {
    flushParagraph();
    closeList();
    continue;
  }
  if (/^>\s?/.test(line)) {
    flushParagraph();
    closeList();
    body.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
    continue;
  }
  paragraph.push(line.trim());
}
flushParagraph();
closeList();

const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>SimplePOS Technical Documentation</title>
<style>
@page { size: A4; margin: 18mm 16mm; }
body { font-family: "Segoe UI", Arial, sans-serif; color: #17202a; line-height: 1.45; font-size: 10pt; }
h1 { color: #0f4c81; font-size: 23pt; border-bottom: 2px solid #6aa7d8; padding-bottom: 6px; page-break-before: always; }
h1:first-of-type { page-break-before: avoid; }
h2 { color: #1b5e8f; font-size: 16pt; margin-top: 22px; }
h3 { color: #275f7e; font-size: 12pt; }
p { margin: 7px 0; }
table { width: 100%; border-collapse: collapse; margin: 10px 0 15px; font-size: 8.5pt; }
th { background: #0f4c81; color: white; text-align: left; }
th, td { border: 1px solid #b9c9d6; padding: 5px 6px; vertical-align: top; }
tr:nth-child(even) td { background: #f3f7fa; }
code { font-family: Consolas, monospace; background: #eef2f5; padding: 1px 3px; border-radius: 3px; }
pre { background: #f2f5f7; border: 1px solid #ccd8df; padding: 8px; white-space: pre-wrap; font-size: 8pt; page-break-inside: avoid; }
blockquote { border-left: 4px solid #6aa7d8; padding: 6px 10px; background: #f3f7fa; }
li { margin: 3px 0; }
a { color: #0f4c81; }
hr { border: none; border-top: 1px solid #b9c9d6; margin: 18px 0; }
</style></head><body>${body.join('\n')}</body></html>`;
fs.writeFileSync(output, html);
console.log(output);
