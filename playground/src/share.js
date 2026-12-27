import { resolvePdfLayout } from 'qr-kit/browser';
import { utf8ByteLen } from 'qr-kit/core';
import { capacity, styles } from './model.js';
import { presets } from './tools.js';

const $ = (id) => document.getElementById(id);
const fields = ['size', 'ecc', 'fg', 'accent', 'bg', 'margin', 'format'];
const geometry = ['pageW', 'pageH', 'pdfSize', 'pdfX', 'pdfY'];
const allowed = ['qr', 'style', 'dual', 'text', ...fields, ...geometry];
const site = 'https://yaroslav3991.github.io/qr-kit/';
const values = (ids) => Object.fromEntries(ids.map((id) => [id, $(id).value]));

function makeLink(style, includeText) {
  // Only serialize known controls. Never serialize a form, a file or its data URL.
  const params = new URLSearchParams({ qr: '1', style, ...values(fields) });
  if (style === 'Logo' && $('dual').checked) params.set('dual', '1');
  if ($('format').value === 'PDF') {
    for (const id of geometry) params.set(id, String($(id).valueAsNumber));
  }
  if (includeText) params.set('text', $('value').value);
  return site + '#' + params;
}

// Reject the whole preset before touching any controls, even when one field is invalid.
function parsePreset(hash) {
  if (hash.length > 2048) return null;
  const p = new URLSearchParams(hash.slice(1));
  const keys = [...p.keys()];
  if (new Set(keys).size !== keys.length || keys.some((k) => !allowed.includes(k))) return null;
  const { qr, style, dual, text, ...controls } = Object.fromEntries(p);
  if (qr !== '1' || !styles.includes(style)) return null;
  if (dual !== undefined && (style !== 'Logo' || dual !== '1')) return null;
  for (const id of ['size', 'ecc', 'format']) {
    if (![...$(id).options].some((o) => o.value === controls[id])) return null;
  }
  if (!/^(?:[4-9]|10)$/.test(controls.margin)) return null;
  if (!['fg', 'bg', 'accent'].every((id) => /^#[0-9a-f]{6}$/i.test(controls[id]))) return null;
  if (text !== undefined) {
    if (!text.trim() || text.includes('\r') || utf8ByteLen(text) > capacity[controls.ecc])
      return null;
    controls.value = text;
  }
  if (controls.format === 'PDF') {
    if (geometry.some((id) => !/^\d+(?:\.\d*)?(?:e[+-]?\d+)?$/i.test(controls[id]))) return null;
    const [width, height, size, x, y] = geometry.map((id) => Number(controls[id]));
    if (width < 1 || height < 1 || width > 14400 || height > 14400 || size < 1) return null;
    try {
      resolvePdfLayout({ page: { width, height }, qr: { size, x, y } });
    } catch {
      return null;
    }
    controls.preset =
      Object.keys(presets).find((k) => presets[k][0] === width && presets[k][1] === height) ??
      'Custom';
  } else if (geometry.some((id) => p.has(id))) return null;
  return { style, dual: dual === '1', controls };
}

export function setupShare({ getStyle, hasUpload, apply, copy, toast }) {
  const dialog = $('shareDialog');
  const include = $('includeText');
  const output = $('shareUrl');
  function refresh() {
    output.value = makeLink(getStyle(), include.checked);
    $('shareWarning').hidden = !include.checked;
    $('shareResult').textContent = '';
  }
  $('share').onclick = () => {
    include.checked = false;
    $('sampleWarning').hidden = !(getStyle() === 'Logo' && hasUpload());
    refresh();
    dialog.showModal();
  };
  dialog.onclose = () => {
    if (dialog.open) return;
    output.value = '';
    $('share').focus({ preventScroll: true });
    include.checked = false;
  };
  include.onchange = refresh;
  output.onclick = () => output.select();
  $('copyShare').onclick = async () => {
    const url = output.value;
    const ok = await copy(url, dialog);
    if (!dialog.open || url !== output.value) return;
    $('shareResult').textContent = ok ? 'Link copied' : 'Select and copy the link above.';
    if (!ok) {
      output.focus();
      output.select();
    }
  };
  function load() {
    if (!location.hash.startsWith('#qr=')) return false;
    const preset = parsePreset(location.hash);
    if (!preset) {
      toast('This shared link is invalid. Settings unchanged.');
      return false;
    }
    dialog.close();
    apply(preset);
    toast(
      preset.controls.value === undefined
        ? 'Shared design loaded with sample text'
        : 'Shared design and QR text loaded',
    );
    return true;
  }
  window.addEventListener('hashchange', load);
  return load;
}
