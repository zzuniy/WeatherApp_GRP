# Makes the Mac, Windows and tray icons from icon.png (1024 px, with the usual Mac margins).
from PIL import Image
import os
here = os.path.dirname(os.path.abspath(__file__))
src = Image.open(os.path.join(here, "icon.png")).convert("RGBA")
src.save(os.path.join(here, "icon.icns"))
win = src.crop((84, 88, 940, 944)).resize((512, 512), Image.LANCZOS)  # Windows icons have almost no margin
win.save(os.path.join(here, "icon.ico"), sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
win.resize((32, 32), Image.LANCZOS).save(os.path.join(here, "..", "src", "tray.png"))
