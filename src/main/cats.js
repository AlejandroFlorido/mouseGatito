// Carga y valida los colores: los incluidos (/cats) y los que el usuario agregue en su carpeta de datos.
import fs from 'node:fs';
import path from 'node:path';

const HEX = /^#[0-9a-f]{6}$/i;
const REQUIRED = ['body', 'line', 'outline', 'eyeRing', 'eyeFill'];
const OPTIONAL = ['shade', 'light', 'mouth', 'nose', 'innerEar', 'stripes', 'spinner'];

export function validateCat(c) {
  if (!c || typeof c !== 'object') return 'no es un objeto JSON';
  if (!/^[a-z0-9-]+$/.test(c.id ?? '')) return '"id" debe usar solo a-z, 0-9 y guiones';
  if (typeof c.name !== 'string' || !c.name) return 'falta "name"';
  for (const k of REQUIRED) if (!HEX.test(c[k] ?? '')) return `"${k}" debe ser un color #rrggbb`;
  for (const k of OPTIONAL) if (c[k] != null && !HEX.test(c[k])) return `"${k}" debe ser un color #rrggbb`;
  return null;
}

export function loadCats(...dirs) {
  const byId = new Map();
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      try {
        const cat = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        const err = validateCat(cat);
        if (err) throw new Error(err);
        byId.set(cat.id, cat);
      } catch (e) { console.warn(`[gatos] se ignora ${f}: ${e.message}`); }
    }
  }
  return [...byId.values()].sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name));
}
