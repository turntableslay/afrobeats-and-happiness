// Renders images/og.jpg (1200x630), images/logo.png (512) and images/apple-touch-icon.png (180).
// Usage: node tools/make_brand_images.js <path-to-node_modules with @fontsource-variable/archivo and @fontsource/dm-mono>
const { chromium } = require('playwright');
const path = require('path');
const nm = process.argv[2];
const root = path.resolve(__dirname, '..');
const img = (f) => 'file://' + path.join(root, 'images', f);
const fonts = `
@font-face{font-family:'Archivo';src:url(file://${nm}/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:'DM Mono';src:url(file://${nm}/@fontsource/dm-mono/files/dm-mono-latin-500-normal.woff2) format('woff2');font-weight:500}`;
const smiley = (s, face = '#F6CE2E', ink = '#2A1C1E') => `<svg viewBox="0 0 100 100" width="${s}" height="${s}"><circle cx="50" cy="50" r="46" fill="${face}" stroke="${ink}" stroke-width="5"/><ellipse cx="37" cy="39" rx="5.5" ry="9" fill="${ink}"/><ellipse cx="63" cy="39" rx="5.5" ry="9" fill="${ink}"/><path d="M28 57 Q50 82 72 57" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/></svg>`;
const logo = (fs) => `<div class="logo" style="font-size:${fs}px"><span class="row">AFR<span class="pill"></span></span><span class="row">BEATS${smiley('0.64em')}</span><span class="sub"><span class="amp">&amp;</span>HAPPINESS</span></div>`;
const css = `${fonts}
html,body{margin:0}body{background:#170F10;font-family:Archivo,sans-serif;color:#FFF8EE}
.logo{display:inline-flex;flex-direction:column;gap:.05em;background:#2A1C1E;color:#FFF8EE;padding:.26em .32em .3em;border-radius:.26em;font-stretch:125%;font-weight:900;line-height:.92}
.logo .row{display:flex;align-items:center;gap:.06em}.logo .pill{display:inline-block;flex:1;min-width:1.4em;height:.66em;border:.15em solid #FFF8EE;border-radius:999px;margin-left:.03em;box-sizing:border-box}
.logo svg{width:.64em;height:.64em}.logo .sub{display:flex;align-items:center;gap:.16em;font-size:.42em;color:#F6CE2E;margin-top:.14em}
.logo .amp{display:inline-flex;align-items:center;justify-content:center;width:1.22em;height:1.22em;border-radius:50%;background:#F6CE2E;color:#2A1C1E;font-size:.9em}`;
const og = `<html><head><style>${css}
.wrap{width:1200px;height:630px;position:relative;overflow:hidden;background:#170F10}
.collage{position:absolute;top:-20px;right:-30px;width:640px;height:680px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;transform:rotate(3deg)}
.collage img{width:100%;height:100%;object-fit:cover;object-position:center 20%;border-radius:18px;filter:grayscale(1) contrast(1.1) brightness(.62)}
.collage img:nth-child(2){transform:translateY(40px)}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#170F10 0%,#170F10 42%,rgba(23,15,16,.55) 70%,rgba(23,15,16,.2) 100%)}
.copy{position:absolute;left:72px;top:70px;display:flex;flex-direction:column;gap:30px}
.genres{font-family:'DM Mono';font-size:24px;letter-spacing:.12em;color:#F6CE2E;text-transform:uppercase}
.cta{align-self:flex-start;display:inline-flex;align-items:center;gap:14px;height:68px;padding:0 30px;border-radius:999px;background:#F6CE2E;color:#170F10;font-stretch:125%;font-weight:900;font-size:26px;text-transform:uppercase}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,248,238,.07) 1.6px,transparent 2px);background-size:24px 24px}
</style></head><body><div class="wrap"><div class="collage"><img src="${img('yellow-crop-top.jpg')}"><img src="${img('four-friends.jpg')}"><img src="${img('black-corset-locs.jpg')}"></div><div class="fade"></div><div class="dots"></div>
<div class="copy">${logo(92)}<div class="genres">Afrobeats · R&amp;B · Amapiano · Dancehall</div><div class="cta">${smiley(40, '#170F10', '#F6CE2E')}Join the Happy List</div></div></div></body></html>`;
const icon = (s, r) => `<html><head><style>${css}body{background:transparent}.i{width:${s}px;height:${s}px;border-radius:${r}px;background:#170F10;display:flex;align-items:center;justify-content:center}</style></head><body><div class="i">${smiley(Math.round(s * 0.78))}</div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const shoot = async (htmlStr, w, h, file, opts = {}) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const tmp = path.join(require('os').tmpdir(), 'aah-brand-' + file + '.html');
    require('fs').writeFileSync(tmp, htmlStr);
    await p.goto('file://' + tmp, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot(Object.assign({ path: path.join(root, 'images', file), omitBackground: !opts.type }, opts)); await p.close(); console.log('wrote', file);
  };
  await shoot(og, 1200, 630, 'og.jpg', { type: 'jpeg', quality: 84 });
  await shoot(icon(512, 112), 512, 512, 'logo.png');
  await shoot(icon(180, 0), 180, 180, 'apple-touch-icon.png');
  await b.close();
})();
