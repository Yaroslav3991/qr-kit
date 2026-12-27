"""Second pass over files saved by the browser suite. Requires OpenCV and Poppler."""
import json
from pathlib import Path
import subprocess
import sys
import cv2
import numpy as np

browsers = sys.argv[1:] or ["chrome", "firefox", "webkit"]
if not sys.argv[1:] and sys.platform == "win32":
    browsers.append("edge")

# Read each downloaded SVG as a file, independently of the browser canvas.
subprocess.run(["node", "--input-type=module", "-e", """
import {Resvg} from '@resvg/resvg-js';
import {readFileSync,writeFileSync} from 'node:fs';
for(const browser of process.argv.slice(1)){
  for(const ecc of 'LMQH'){
    const path='dist/'+browser+'/'+ecc+'.svg';
    const svg=readFileSync(path);
    writeFileSync(path+'.png',new Resvg(svg,{font:{loadSystemFonts:false}}).render().asPng());
  }
}
""", *browsers], check=True)
results = []
for browser in browsers:
    for level in "LMQH":
        expected = "https://example.org/qr-kit/" + level
        for fmt in ["svg", "png", "jpeg", "pdf"]:
            path = Path("dist") / browser / (level + "." + fmt)
            image = path
            if fmt == "svg":
                image = path.with_suffix(".svg.png")
            if fmt == "pdf":
                subprocess.run(["pdftoppm", "-singlefile", "-png", "-r", "144", str(path), str(path)],
                               capture_output=True, check=True)
                image = path.with_suffix(".pdf.png")
            frame = cv2.imdecode(np.frombuffer(image.read_bytes(), np.uint8), cv2.IMREAD_COLOR)
            text = cv2.QRCodeDetector().detectAndDecode(frame)[0]
            results.append({"path": str(path), "match": text == expected})
Path("dist/file-scans.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
failures = [row["path"] for row in results if not row["match"]]
print("OpenCV", cv2.__version__, "decoded", len(results)-len(failures), "of", len(results), "files")
if failures:
    raise SystemExit("Mismatched or unreadable files: " + ", ".join(failures))
