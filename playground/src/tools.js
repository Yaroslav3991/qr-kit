import { buildQrLink, utf8ByteLen, qrCapacity } from 'qr-kit/core';
import { resolvePdfLayout, pdfLabels } from 'qr-kit/browser';
import { uri } from './checks.js';

const $ = (id) => document.getElementById(id);
const val = (id) => $(id).valueAsNumber;
export const presets = { A4: [595.276, 841.89], A5: [419.528, 595.276], Letter: [612, 792] };
const svgNode = (name, attrs) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

function updateLink() {
  $('useLink').disabled = $('copyLink').disabled = true;
  for (const key of ['fullUrl', 'qrUrl', 'fullBytes', 'qrBytes', 'linkStatus'])
    $(key).textContent = '';
  $('trimKey').disabled = $('strategy').value === 'error';
  const status = $('linkStatus');
  try {
    const url = new URL($('baseUrl').value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password)
      throw Error('Use an HTTP or HTTPS address without credentials.');
    const data = buildQrLink({
      baseUrl: url.href,
      payload: JSON.parse($('payload').value),
      paramName: $('paramName').value,
      qrBudgetBytes: val('budget'),
      trimKey: $('trimKey').value,
      strategy: $('strategy').value,
      removeProtocol: $('removeProtocol').checked,
    });
    $('fullUrl').textContent = data.fullUrl;
    $('fullBytes').textContent = utf8ByteLen(data.fullUrl) + ' B';
    $('copyLink').disabled = false;
    if (data.error)
      throw Error('Over budget. Increase the byte limit or change the overflow field.');
    $('qrUrl').textContent = data.qrUrl;
    const bytes = utf8ByteLen(data.qrUrl);
    $('qrBytes').textContent = bytes + ' / ' + val('budget') + ' B';
    const cap = qrCapacity({ eccLevel: $('ecc').value, maxVersion: 12 });
    if (bytes > cap)
      throw Error(
        'QR capacity is ' + cap + ' bytes. Reduce the budget or change error correction.',
      );
    status.dataset.error = 'false';
    status.textContent = data.removed
      ? 'Field removed from QR.'
      : data.trimmed
        ? 'Field shortened for QR.'
        : 'All fields fit.';
    $('useLink').disabled = false;
  } catch (e) {
    status.dataset.error = 'true';
    status.textContent = e instanceof SyntaxError ? 'Enter a valid JSON object.' : e.message;
  }
}

function drawPage(options, item) {
  const { page, qr } = options;
  const labels = pdfLabels(options);
  const preview = $('pdfPreview');
  preview.setAttribute('viewBox', '0 0 ' + page.width + ' ' + page.height);
  preview.style.aspectRatio = page.width + ' / ' + page.height;
  preview.style.width = 'min(100%, ' + (page.width / page.height) * 206 + 'px)';
  preview.style.height = 'auto';
  for (const label of labels) {
    const node = svgNode('text', {
      x: label.x,
      y: page.height - label.y,
      'font-family': 'Arial,sans-serif',
      'font-size': label.size,
    });
    node.textContent = label.text;
    preview.append(node);
    if (node.getComputedTextLength() > label.width) {
      node.setAttribute('textLength', label.width);
      node.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  }
  if (item)
    preview.append(
      svgNode('image', {
        href: uri(item.svg),
        width: qr.size,
        height: qr.size,
        x: qr.x,
        y: page.height - qr.y - qr.size,
      }),
    );
}

export function setupTools({ copy, apply, download }) {
  let item = null,
    ready = false,
    pdf = null,
    version = 0,
    busy = false;
  function invalidateFile() {
    version++;
    $('exportStatus').textContent = '';
    $('exportStatus').hidden = $('starPrompt').hidden = true;
  }
  function open(name) {
    for (const id of ['link', 'pdf']) {
      $(id + 'Panel').hidden = id !== name;
      $(id + 'Toggle').setAttribute('aria-expanded', String(id === name));
    }
    if (name === 'pdf') refresh();
  }
  function refresh() {
    const status = $('pdfStatus');
    pdf = null;
    $('pdfPreview').replaceChildren();
    $('pdfPreview').setAttribute('hidden', '');
    try {
      const options = {
        ...resolvePdfLayout({
          page: { width: val('pageW'), height: val('pageH') },
          qr: { x: val('pdfX'), y: val('pdfY'), size: val('pdfSize') },
        }),
        title: $('pdfTitle').value,
        org: $('pdfOrg').value,
      };
      $('pdfPreview').removeAttribute('hidden');
      drawPage(options, item);
      pdf = options;
      status.dataset.error = 'false';
      status.textContent = ready
        ? 'QR width ' + ((options.qr.size * 25.4) / 72).toFixed(1) + ' mm · 72 pt per inch'
        : 'Waiting for a verified QR.';
    } catch (e) {
      $('pdfPreview').setAttribute('hidden', '');
      status.dataset.error = 'true';
      status.textContent = e.message;
    }
    const isPDF = $('format').value === 'PDF';
    $('pdfWarning').hidden = !isPDF || !!pdf;
    $('pdfWarning').textContent = pdf ? '' : 'Check PDF layout. ' + status.textContent;
    $('savePdf').disabled = busy || !ready || !pdf;
    $('share').disabled = busy || !ready || (isPDF && (!pdf || !$('pdfPanel').checkValidity()));
    $('download').disabled = busy || !ready || (isPDF && !pdf);
  }
  function center() {
    $('pdfX').value = ((val('pageW') - val('pdfSize')) / 2).toFixed(3);
    $('pdfY').value = ((val('pageH') - val('pdfSize')) / 2).toFixed(3);
  }
  for (const id of ['pdf', 'link'])
    $(id + 'Toggle').onclick = () => open($(id + 'Panel').hidden ? id : null);
  $('linkPanel').oninput = updateLink;
  $('ecc').addEventListener('input', updateLink);
  $('copyLink').onclick = () => copy($('fullUrl').textContent);
  $('linkPanel').onsubmit = (e) => {
    e.preventDefault();
    updateLink();
    if ($('useLink').disabled) return;
    apply($('qrUrl').textContent);
    open(null);
    $('value').focus();
  };
  $('centerQr').onclick = () => {
    center();
    invalidateFile();
    refresh();
  };
  $('pdfPanel').oninput = (e) => {
    const id = e.target.id;
    if (id === 'preset' && presets[e.target.value]) {
      const [width, height] = presets[e.target.value];
      $('pageW').value = width;
      $('pageH').value = height;
      center();
    }
    if (id === 'pageW' || id === 'pageH') $('preset').value = 'Custom';
    invalidateFile();
    refresh();
  };
  $('pdfPanel').onsubmit = (e) => {
    e.preventDefault();
    if (!$('savePdf').disabled) download('PDF');
  };
  $('format').oninput = () => {
    invalidateFile();
    if ($('format').value === 'PDF') {
      open('pdf');
      $('pdfPanel').scrollIntoView({ block: 'nearest' });
    } else if (!$('pdfPanel').hidden) open(null);
    refresh();
  };
  updateLink();
  return {
    sync() {
      updateLink();
      if ($('format').value === 'PDF') open('pdf');
    },
    setBusy(pending) {
      busy = pending;
      refresh();
    },
    get options() {
      return pdf;
    },
    get version() {
      return version;
    },
    reset() {
      invalidateFile();
      $('linkPanel').reset();
      $('pdfPanel').reset();
      open(null);
      updateLink();
    },
    setPreview(next, ok = false) {
      if (!next) invalidateFile();
      item = next;
      ready = ok;
      refresh();
    },
  };
}
