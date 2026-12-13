"""Creates Heures/Assets.xcassets (app icon + launch colour). Run by the TestFlight workflow before xcodegen."""
import json, math, os
from PIL import Image, ImageDraw

root = os.path.join(os.path.dirname(__file__), '..', 'Heures', 'Assets.xcassets')
def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f: json.dump(data, f, indent=2)

info = {"author": "xcode", "version": 1}
write(os.path.join(root, 'Contents.json'), {"info": info})
write(os.path.join(root, 'LaunchBackground.colorset', 'Contents.json'),
      {"colors": [{"color": {"color-space": "srgb", "components": {"alpha": "1.000", "red": "1.000", "green": "0.392", "blue": "0.078"}}, "idiom": "universal"}], "info": info})
write(os.path.join(root, 'AppIcon.appiconset', 'Contents.json'),
      {"images": [{"filename": "AppIcon.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}], "info": info})

S = 1024
import glob
pngs = sorted(glob.glob(os.path.join(os.path.dirname(__file__), '*.png')))  # any icon image dropped into tools/
src = pngs[0] if pngs else None
if src:
    # Your icon: trim the black edge around the glowing frame, then make it 1024x1024 with no transparency.
    im = Image.open(src).convert('RGB')
    box = im.point(lambda v: 255 if v > 40 else 0).getbbox() or (0, 0, im.width, im.height)
    if min(box[0], box[1], im.width - box[2], im.height - box[3]) > im.width * 0.08: box = (0, 0, im.width, im.height)  # dark-background icon: don't trim
    side = max(box[2] - box[0], box[3] - box[1]); cx, cy = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
    im = im.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2))
    im.resize((S, S), Image.LANCZOS).save(os.path.join(root, 'AppIcon.appiconset', 'AppIcon.png'))
    print('assets written from', os.path.basename(src)); raise SystemExit
# Fallback icon: clock on hi-vis orange with a tape-measure strip
ss = 4; W = S * ss
orange, ink, cream = (255, 100, 20), (22, 18, 14), (255, 244, 232)
im = Image.new('RGB', (W, W), orange); d = ImageDraw.Draw(im)
cx, cy, R = W // 2, int(W * 0.46), int(W * 0.31)
d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=cream, outline=ink, width=int(W * 0.045))
for i in range(12):
    a = math.radians(i * 30); r1 = R * 0.78; r2 = R * (0.64 if i % 3 == 0 else 0.71)
    d.line([cx + r1 * math.sin(a), cy - r1 * math.cos(a), cx + r2 * math.sin(a), cy - r2 * math.cos(a)],
           fill=ink, width=int(W * (0.024 if i % 3 == 0 else 0.013)))
def hand(deg, length, width):
    a = math.radians(deg); x, y = cx + length * math.sin(a), cy - length * math.cos(a)
    d.line([cx, cy, x, y], fill=ink, width=width)
    d.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill=ink)
hand(10 * 30 + 10 * 0.5, R * 0.45, int(W * 0.042))
hand(10 * 6, R * 0.64, int(W * 0.03))
d.ellipse([cx - W * 0.032, cy - W * 0.032, cx + W * 0.032, cy + W * 0.032], fill=orange, outline=ink, width=int(W * 0.012))
y0, y1 = int(W * 0.84), int(W * 0.94)
d.rectangle([0, y0, W, y1], fill=ink)
for i in range(41):
    x = int(W * 0.05 + i * W * 0.9 / 40); h = (y1 - y0) * (0.6 if i % 5 == 0 else 0.3)
    d.line([x, y0, x, y0 + h], fill=orange, width=int(W * 0.006))
im.resize((S, S), Image.LANCZOS).save(os.path.join(root, 'AppIcon.appiconset', 'AppIcon.png'))
print('assets written')
