// Uso: electron tools/render.cjs trabajos.json  → [{ out, cat, items, cols, cw, ch, k, bones, bg }]
const { app, BrowserWindow } = require('electron'); const fs = require('fs'), path = require('path');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false }); w.webContents.on('console-message', (e) => console.log(e.message));
  await w.loadFile(path.join(__dirname, 'render.html'));
  for (const j of JSON.parse(fs.readFileSync(process.argv.at(-1), 'utf8'))) {
    const cat = (id) => JSON.parse(fs.readFileSync(path.join(__dirname, '../cats', id + '.json'), 'utf8'));
    const items = j.items.map((i) => [i[0], i[1], i[2] ?? -135, i[3] ? cat(i[3]) : null]);
    const url = await w.webContents.executeJavaScript(`render(${JSON.stringify(cat(j.cat ?? 'negro'))},${JSON.stringify(items)},${j.cols},${j.cw},${j.ch},${j.k},${!!j.bones},${JSON.stringify(j.bg ?? '')})`);
    fs.writeFileSync(j.out, Buffer.from(url.split(',')[1], 'base64'));
  }
  app.quit();
});
