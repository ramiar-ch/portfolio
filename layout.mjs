import { name, menu } from './site.mjs';

export const layout = (title, content, head = '') => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · ${name}</title>
  <link rel="stylesheet" href="static/style.css">${head}
</head>
<body>
<div id="menu">
<a class="title" href="./">${name}</a>
<ul>
${menu.map(({ slug, label }) => `  <li><a href="${slug}">${label}</a></li>`).join('\n')}
</ul>
</div>
<div id="left">&nbsp;</div>
<div id="content">
${content}</div>
</body>
</html>
`;
