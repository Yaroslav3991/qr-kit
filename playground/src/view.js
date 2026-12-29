import { prepare, sample, styles, capacity } from './model.js';
import { raster, simulate, verify, uri } from './checks.js';
import { setupShare } from './share.js';
import { setupTools } from './tools.js';
import { checkedExport } from './export.js';
import { downloadBlob } from 'qr-kit/browser';

const $ = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
const group = (key, value) =>
  all('[data-' + key + ']')
    .filter((el) => el.tagName === 'BUTTON')
    .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset[key] === value)));
const settings = ['value', 'size', 'ecc', 'fg', 'accent', 'bg', 'margin'];
// Reloading a form can restore user input before the module runs (Firefox).
const defaults = Object.fromEntries(
  settings.map((id) => {
    const el = $(id);
    const value = el.options
      ? [...el.options].find((option) => option.defaultSelected).value
      : el.defaultValue;
    return [id, value];
  }),
);
for (const opt of $('size').options) {
  opt.value = opt.textContent;
  opt.textContent += ' px';
}
const readings = all('#readings>div');
const logoSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="9" fill="#234be3"/><path fill="white" d="M17 6h6v11h11v6H23v11h-6V23H6v-6h11Z"/></svg>';
const initialLogo = 'data:image/svg+xml;base64,' + btoa(logoSvg);
let style = 'Duo',
  lang = 'JavaScript',
  logo = initialLogo,
  active = null,
  revision = 0,
  galleryId = 0,
  fileId = 0;
let timer,
  hideToast,
  controller,
  uploading = false;
const tools = setupTools({
  copy,
  apply: (value) => {
    $('value').value = value;
    update();
  },
  download,
});

function toast(text) {
  clearTimeout(hideToast);
  $('toast').textContent = text;
  $('toast').hidden = false;
  hideToast = setTimeout(() => ($('toast').hidden = true), 2600);
}

function displaySample() {
  const code = $('code');
  code.replaceChildren();
  if (!active) {
    code.textContent = 'Waiting for a valid QR.';
    $('note').textContent = '';
    return;
  }
  const { preview } = sample(active, lang);
  const tokens = preview.split(
    /("(?:\\.|[^"\\])*"|'[^']*'|\b(?:import|from|const|export|default|function|return|true)\b|\b\d+(?:\.\d+)?\b)/g,
  );
  tokens.forEach((word, i) => {
    if (i % 2 === 0) {
      code.append(word);
      return;
    }
    const part = document.createElement('span');
    part.className = /^['"]/.test(word) ? 'st' : /^\d/.test(word) ? 'num' : 'kw';
    part.textContent = word;
    code.append(part);
  });
  $('note').textContent = active.logo
    ? 'Copy includes the embedded logo data.'
    : lang === 'React'
      ? 'Use in a React project with JSX support.'
      : 'The svg variable contains the complete SVG.';
}
function status(el, ok, label) {
  el.textContent = label;
  if (ok == null) delete el.dataset.pass;
  else el.dataset.pass = String(ok);
}

function resetReadings() {
  for (const row of readings) {
    const canvas = row.querySelector('canvas');
    canvas.width = canvas.height = 56;
    status(row.querySelector('strong'), null, '—');
  }
}
async function scan(item, version) {
  try {
    const full = await raster(item.svg, item.options.size);
    if (version !== revision) return;
    for (const [mode, row] of readings.entries()) {
      if (version !== revision) return;
      const output = simulate(full, mode);
      if (!output) {
        status(row.querySelector('strong'), null, 'Unavailable');
        continue;
      }
      const canvas = row.querySelector('canvas');
      canvas.width = canvas.height = output.width;
      canvas.getContext('2d').drawImage(output, 0, 0);
      const ok = verify(output, item.bytes);
      status(row.querySelector('strong'), ok, ok ? 'Matched' : 'Failed');
      if (mode === 0) {
        status($('status'), ok, ok ? 'Scan matched' : 'Scan failed');
        tools.setPreview(item, ok);
        $('copyCode').disabled = !ok;
        if (!ok) {
          $('error').textContent =
            'Cannot verify this image. Increase contrast, change style or choose a larger size.';
          $('error').hidden = false;
        }
      }
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  } catch {
    if (version === revision) {
      tools.setPreview(item, false);
      $('copyCode').disabled = true;
      status($('status'), false, 'Scan unavailable');
      $('error').textContent = 'Unable to read the image. Try a different style.';
      $('error').hidden = false;
    }
  }
}
function toggleGallery(open) {
  $('gallery').hidden = !open;
  $('compare').setAttribute('aria-expanded', String(open));
  if (open) {
    compare(++galleryId);
    $('closeGallery').focus({ preventScroll: true });
    $('gallery').scrollIntoView({ block: 'nearest' });
  } else ++galleryId;
}

function invalidate() {
  $('exportStatus').hidden = true;
  ++revision;
  ++galleryId;
  controller?.abort();
  controller = new AbortController();
  active = null;
  clearTimeout(timer);
  tools.setPreview(null);
  resetReadings();
  $('copyCode').disabled = $('compare').disabled = true;
  $('qr').hidden = true;
  $('qr').removeAttribute('src');
  $('error').hidden = true;
  $('fitStatus').textContent = '';
  $('empty').hidden = false;
  $('empty').textContent = 'Checking…';
  status($('status'), null, 'Checking…');
  for (const img of all('#variations img')) img.removeAttribute('src');
  for (const output of all('#variations strong')) status(output, null, 'Checking…');
  displaySample();
}

function update() {
  invalidate();
  const rev = revision;
  const value = $('value').value,
    ecc = $('ecc').value,
    quiet = +$('margin').value;
  const bytes = new TextEncoder().encode(value).length;
  $('value').setAttribute('aria-invalid', 'false');
  $('length').textContent = bytes + ' / ' + capacity[ecc] + ' B';
  $('length').classList.toggle('over', bytes > capacity[ecc]);
  $('quiet').textContent = quiet + ' modules min.';
  $('logoBox').hidden = style !== 'Logo';
  $('tryLogo').hidden = style === 'Logo' || logo !== initialLogo || uploading;
  $('clearLogo').hidden = logo === initialLogo && !uploading;
  $('accentField').hidden = !['Duo', 'Logo'].includes(style);
  for (const k of ['fg', 'bg', 'accent']) $(k).nextElementSibling.textContent = $(k).value;
  group('style', style);
  try {
    const { variant, model, resolve, step } = prepare({
      value,
      ecc,
      size: +$('size').value,
      quiet,
      fg: $('fg').value,
      accent: $('accent').value,
      bg: $('bg').value,
      logo,
      dual: $('dual').checked,
      signal: controller.signal,
      progress: (px) => {
        if (rev === revision) $('fitStatus').textContent = 'Testing ' + px + ' px…';
      },
    });
    $('meta').textContent =
      'v' + model.version + ' · ' + model.size + ' × ' + model.size + ' · ECC ' + model.eccLevel;
    $('meta').title = step + ' px per module';
    for (const button of all('#styles button'))
      button.querySelector('img').src = uri(variant(button.dataset.style).svg);
    if (style === 'Logo' && uploading) return;
    timer = setTimeout(async () => {
      try {
        const selected = await resolve(style);
        if (rev !== revision) return;
        active = { ...selected, resolve };
        $('empty').hidden = true;
        $('qr').src = uri(selected.svg);
        $('qr').hidden = false;
        $('qr').alt = style + ' QR code, version ' + model.version;
        if (selected.logo) {
          $('fitStatus').textContent =
            'Auto · ' +
            selected.options.logoSize +
            ' px · ' +
            selected.attempts +
            ' ' +
            (selected.attempts === 1 ? 'try' : 'tries') +
            ' · jsQR' +
            (selected.dual ? ' + ZXing' : '');
          $('styles').querySelector('[data-style=Logo] img').src = uri(selected.svg);
        }
        tools.setPreview(active);
        $('compare').disabled = false;
        displaySample();
        scan(active, rev);
        compare(galleryId);
      } catch (e) {
        if (rev !== revision) return;
        $('fitStatus').textContent = 'No verified size';
        $('empty').textContent = 'Try another size or style';
        $('error').textContent = e.message;
        $('error').hidden = false;
        status($('status'), false, 'Scan failed');
        toggleGallery(false);
      }
    }, 80);
  } catch (e) {
    $('error').textContent = e.message;
    $('error').hidden = false;
    $('value').setAttribute('aria-invalid', 'true');
    $('empty').textContent = bytes ? 'Check your input' : 'Enter a URL or text';
    $('meta').textContent = '—';
    status($('status'), null, 'No preview');
    for (const img of all('#styles img')) img.removeAttribute('src');
    toggleGallery(false);
  }
}

async function compare(groupId) {
  if (!active || $('gallery').hidden) return;
  const current = active;
  for (const [i, row] of all('#variations button').entries()) {
    if (groupId !== galleryId) return;
    const output = row.querySelector('strong');
    status(output, null, 'Checking…');
    try {
      const item = await current.resolve(styles[i]);
      if (groupId !== galleryId) return;
      row.querySelector('img').src = uri(item.svg);
      const canvas = await raster(item.svg, item.options.size);
      if (groupId !== galleryId) return;
      const matched = verify(canvas, item.bytes);
      status(output, matched, matched ? 'Scan matched' : 'Scan failed');
    } catch {
      if (groupId === galleryId) status(output, false, 'Scan failed');
    }
  }
}

for (const name of styles) {
  const button = document.createElement('button');
  button.dataset.style = name;
  const image = document.createElement('img');
  image.alt = '';
  button.append(image, name, document.createElement('strong'));
  $('variations').append(button);
}
all('button[data-style]').forEach(
  (button) =>
    (button.onclick = () => {
      const fromGallery = button.closest('#gallery');
      style = button.dataset.style;
      update();
      if (fromGallery) {
        $('compare').focus();
        $('live').scrollIntoView({ block: 'center' });
      }
    }),
);
all('button[data-lang]').forEach(
  (b) =>
    (b.onclick = () => {
      lang = b.dataset.lang;
      group('lang', lang);
      displaySample();
    }),
);
all('button[data-theme]').forEach(
  (b) =>
    (b.onclick = () => {
      document.documentElement.dataset.theme = b.dataset.theme;
      group('theme', b.dataset.theme);
    }),
);
$('compare').onclick = () => toggleGallery($('gallery').hidden);
$('closeGallery').onclick = () => {
  toggleGallery(false);
  $('compare').focus();
};
$('gallery').onkeydown = (event) => {
  if (event.key === 'Escape') $('closeGallery').click();
};
for (const id of settings) $(id).addEventListener('input', update);
$('dual').oninput = update;
function restoreLogo() {
  uploading = false;
  ++fileId;
  logo = initialLogo;
  $('fileError').textContent = '';
  $('upload').value = '';
}
$('tryLogo').onclick = () => {
  style = 'Logo';
  update();
  $('styles').querySelector('[data-style=Logo]').focus({ preventScroll: true });
};
$('clearLogo').onclick = () => {
  restoreLogo();
  update();
};
function resetEditor(preset) {
  restoreLogo();
  style = 'Duo';
  for (const [id, value] of Object.entries(defaults)) $(id).value = value;
  $('format').value = 'SVG';
  $('dual').checked = false;
  tools.reset();
  toggleGallery(false);
  if (preset) {
    for (const [id, value] of Object.entries(preset.controls)) $(id).value = value;
    style = preset.style;
    $('dual').checked = preset.dual;
    tools.sync();
  }
  update();
}
$('reset').onclick = () => {
  if (location.hash.startsWith('#qr=')) {
    try {
      history.replaceState(null, '', location.href.split('#')[0]);
    } catch {
      location.hash = '';
    }
  }
  resetEditor();
};
$('upload').onchange = async () => {
  const id = ++fileId,
    file = $('upload').files[0];
  if (!file) {
    restoreLogo();
    update();
    return;
  }
  uploading = true;
  update();
  $('fileError').textContent = 'Reading image…';
  try {
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024)
      throw Error();
    const img = await createImageBitmap(file, { resizeWidth: 144, resizeQuality: 'high' });
    if (id !== fileId) {
      img.close();
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 144;
    const w = Math.min(144, (144 * img.width) / img.height),
      h = Math.min(144, (144 * img.height) / img.width);
    canvas.getContext('2d').drawImage(img, (144 - w) / 2, (144 - h) / 2, w, h);
    img.close();
    logo = canvas.toDataURL();
    uploading = false;
    $('fileError').textContent = '';
    update();
  } catch {
    if (id === fileId) {
      restoreLogo();
      $('fileError').textContent = 'Using the default logo. Choose a valid PNG or JPEG up to 2 MB.';
      update();
    }
  }
};
async function copy(text, dialog = null) {
  let success = false;
  try {
    await navigator.clipboard.writeText(text);
    success = true;
  } catch {
    const input = document.createElement('textarea');
    input.value = text;
    input.style.position = 'fixed';
    input.style.inset = '0';
    (dialog ?? document.body).append(input);
    input.select();
    try {
      success = document.execCommand('copy');
    } catch {
    } finally {
      input.remove();
    }
  }
  if (!dialog) {
    toast(success ? 'Copied to clipboard' : 'Clipboard unavailable. Select the text manually.');
  }
  return success;
}
$('install').onclick = () => copy('npm install qr-kit@3');
$('copyCode').onclick = () => {
  if (active) copy(sample(active, lang).text);
};

$('download').onclick = () => download($('format').value);
async function download(format) {
  if (!active || $('download').disabled || (format === 'PDF' && $('savePdf').disabled)) return;
  const item = active,
    version = tools.version;
  const current = () => active === item && version === tools.version;
  const line = $('exportStatus');
  $('starPrompt').hidden = true;
  line.hidden = false;
  status(line, null, 'Checking the ' + format + ' file…');
  tools.setBusy(true);
  try {
    const file = await checkedExport(item, format, tools.options, controller.signal);
    if (!current()) return;
    downloadBlob(file, 'qr-' + style.toLowerCase() + '.' + format.toLowerCase());
    status(
      line,
      true,
      format + ' verified · ' + (item.dual ? 'jsQR + ZXing' : 'jsQR') + ' matched',
    );
    $('starPrompt').hidden = false;
    if (format === 'PDF' && !$('pdfPanel').hidden) toast('PDF verified. Download started.');
  } catch (error) {
    if (!current()) return;
    console.warn('Export failed', error?.name, error?.message);
    if (format === 'PDF' && !$('pdfPanel').hidden) toast('PDF check failed. Try a larger QR.');
    status(
      line,
      false,
      format +
        ' verification failed. ' +
        (format === 'PDF'
          ? 'Increase the printed QR size or contrast.'
          : 'Try a larger size or more contrast.'),
    );
  } finally {
    tools.setBusy(false);
  }
}
const loadShared = setupShare({
  getStyle: () => style,
  hasUpload: () => logo !== initialLogo,
  apply: resetEditor,
  copy,
  toast,
});
if (!loadShared()) update();
