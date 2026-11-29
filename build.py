# Builds public/ (what Cloudflare Pages serves) from src/: index.html + events.html share one header, Happy List card and footer.
import shutil, pathlib
root = pathlib.Path(__file__).parent
src, out = root / 'src', root / 'public'
part = lambda n: (src / 'partials' / n).read_text()
pages = {
    'index.html': ('Afrobeats & Happiness', 'Afrobeats, R&amp;B, Amapiano and Dancehall on one dance floor. Join the Happy List to hear first when we land in your city.', 'index.body.html', ''),
    'events.html': ('Events · Afrobeats & Happiness', 'Upcoming and past Afrobeats &amp; Happiness parties. Join the Happy List to hear first when we land in your city.', 'events.body.html', ' aria-current="page"'),
}
if out.exists(): shutil.rmtree(out)
out.mkdir()
for name, (title, desc, body, cur) in pages.items():
    head = part('head.html').replace('{{TITLE}}', title.replace('&', '&amp;')).replace('{{DESC}}', desc).replace('{{CUR_EVENTS}}', cur)
    html = head + (src / body).read_text().replace('{{JOIN}}', part('join.html')) + part('footer.html')
    (out / name).write_text(html)
for d in ('css', 'js', 'data'):
    shutil.copytree(src / 'assets' / d, out / d)
shutil.copytree(root / 'images', out / 'images')
(out / '_headers').write_text("/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n/images/*\n  Cache-Control: public, max-age=31536000, immutable\n")
print('built', sorted(p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file()))
