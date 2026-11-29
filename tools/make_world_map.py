# Generates images/world-dots.svg: a muted dot-matrix world map (equirectangular) with pulsing pins for event cities.
import sys
from global_land_mask import globe
STEP = 2.0                      # degrees between dots
LAT_TOP, LAT_BOT = 78, -56
W = 360 / STEP * 10             # 10 px per step
H = (LAT_TOP - LAT_BOT) / STEP * 10
def xy(lat, lon): return ((lon + 180) / STEP * 10, (LAT_TOP - lat) / STEP * 10)
d = []
lat = LAT_TOP
while lat >= LAT_BOT:
    lon = -180 + STEP / 2
    while lon < 180:
        if globe.is_land(lat, lon):
            x, y = xy(lat, lon); d.append(f"M{x:.0f} {y:.0f}h0")
        lon += STEP
    lat -= STEP
pins = {'Dallas': (32.78, -96.80), 'Austin': (30.27, -97.74), 'Phoenix': (33.45, -112.07)}
pin_svg = []
for i, (name, (la, lo)) in enumerate(pins.items()):
    x, y = xy(la, lo)
    delay = i * 0.9
    pin_svg.append(
        f'<g transform="translate({x:.0f} {y:.0f})"><circle r="9" fill="none" stroke="#F6CE2E" stroke-width="2" opacity="0">'
        f'<animate attributeName="r" values="6;34" dur="2.8s" begin="{delay}s" repeatCount="indefinite"/>'
        f'<animate attributeName="opacity" values=".7;0" dur="2.8s" begin="{delay}s" repeatCount="indefinite"/></circle>'
        f'<circle r="6" fill="#F6CE2E"/></g>')
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}">'
       f'<path d="{"".join(d)}" stroke="#FFF8EE" stroke-width="5.2" stroke-linecap="round" fill="none"/>'
       + "".join(pin_svg) + '</svg>')
open(sys.argv[1], 'w').write(svg)
print(len(d), 'dots', round(len(svg) / 1024), 'KB', f'{W:.0f}x{H:.0f}')
