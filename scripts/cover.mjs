import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { makeQr, makeQrSvgString } from "qr-kit/core";

const font = (file) =>
  "data:font/woff2;base64," +
  readFileSync("node_modules/" + file).toString("base64");
const sans = font(
  "@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
);
const mono = font(
  "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
);
const social = process.argv.includes("--social");
const qr = makeQr("https://yaroslav3991.github.io/qr-kit/");
const svg = makeQrSvgString(qr, {
  size: (qr.size + 8) * 8,
  quietZoneModules: 4,
  fg: "#162140",
  fnColor: "#234be3",
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: social
      ? { width: 1280, height: 640 }
      : { width: 1440, height: 428 },
  });
  await page.setContent(`<!doctype html>
  <style>
    @font-face{font-family:Manrope;src:url(${sans});font-weight:200 800}
    @font-face{font-family:Mono;src:url(${mono})}
    body{margin:0;color:white;background:#111b37;font:32px Manrope}
    .grid{position:absolute;inset:0;background:
      linear-gradient(90deg,#111b37 15%,transparent 86%),
      linear-gradient(#91a7ff2b 1px,transparent 1px) 0 -12px / 48px 48px,
      linear-gradient(90deg,#91a7ff2b 1px,transparent 1px) 0 0 / 48px 48px,
      radial-gradient(ellipse 50% 150% at 88% 55%,#234be3,transparent)}
    section{position:absolute;left:84px;top:61px}
    h1{font:800 142px/1.15 Manrope;letter-spacing:-9px;margin:0 0 24px -5px}
    small{font:32px Mono;letter-spacing:-1.5px;color:#b6caff;margin-left:28px;vertical-align:super}
    p{font:600 42px/1.35 Manrope;letter-spacing:-1.7px;margin:0}
    b{font-weight:600;color:#b6caff}
    aside{position:absolute;left:958px;top:49px;padding:16px}
    svg{display:block;border-radius:10px;box-shadow:0 16px 32px #091b6336}
    i{position:absolute;width:29px;height:29px;border:solid #c4d4ff;border-width:3px 0 0 3px}
    i:nth-child(1){top:0;left:0}i:nth-child(2){top:0;right:0;rotate:90deg}
    i:nth-child(3){right:0;bottom:0;rotate:180deg}i:nth-child(4){bottom:0;left:0;rotate:270deg}
  </style>
  <div class="grid"></div>
  <section><h1>qr-kit<small>v3.0</small></h1>
    <p>QR codes for JavaScript and React.<br><b>Check the file before you print.</b></p>
  </section>
  <aside><i></i><i></i><i></i><i></i>${svg}</aside>`);
  await page.evaluate(() => document.fonts.ready);
  if (social) {
    await page.addStyleTag({
      content: `
      section{top:106px;left:82px}
      h1{font-size:152px; margin-bottom:34px}
      p{font-size:39px}
      aside{left:838px;top:130px;height:328px}
      aside:after{content:"Scan to try the playground";display:block;font:18px Mono;text-align:center;color:#e0e9ff;position:relative;top:54px}
      section:after{content:"$ npm install qr-kit";display:block;margin-top:50px;color:#b6caff;font:27px Mono}
    `,
    });
    await page.screenshot({ path: "docs/social-preview.png" });
  } else {
    await page.screenshot({ path: "docs/qr-kit-3.png" });
  }
} finally {
  await browser.close();
}
