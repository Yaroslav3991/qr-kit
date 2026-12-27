# Architecture decisions

## Package boundaries

qr-kit is a single ESM package. The encoder works in a Node process, browser or worker. A client importing the root can use the encoder, links, SVG, logos and Canvas without installing React. The component and hooks live at `qr-kit/react`. Browser downloads and document generation live at `qr-kit/browser`. Source ships as JavaScript. React uses createElement so the installed library requires no JSX loader. Package exports and their declarations are checked on a real npm tarball.

| Directory | Responsibility |
| --- | --- |
| src/core | Capacity, byte encoding, Reed–Solomon blocks, placement, mask scoring and integer layout |
| src/links | URL handling, payload encoding and length budgets |
| src/renderers | SVG, Canvas, module shapes, logo composition and fitting |
| src/browser | Rasterization, downloads, PDF page layout, PDF writing and posters |
| src/react | SVG component, synchronous hook and shared worker hook |
| src/worker | Request handler and module worker entry |
| playground/src | Editor state, code samples, optional scan engines and print controls |
| types | Declaration files for each exported module |

## Encoding

The supported range is byte mode, L, M, Q and H, versions 1–12. The same table powers version selection and the public byte budget. The encoder uses TextEncoder and caches generator polynomials by block size. A flat Uint8Array holds the modules. The second array records reserved locations once, before the data bits are placed. The worker transfers both buffers. Each candidate mask includes its own format information and the symbol's version bits before scoring.

## Rendering

The canvas, SVG and React adapters share integer geometry. Four modules of quiet zone are the default for rendered output. An explicit pixel margin allows older layouts. Supplying both minima selects the largest module satisfying both constraints. A single path covers a single-color symbol. A separate path colors function cells when requested. Rounded corners apply only to data cells.

The logo background and image sit between the data and function layers. Both light and dark function cells survive over the artwork. A centered alignment pattern can interrupt an image on a large symbol. The fitting search skips sizes entirely hidden by that pattern. Area limits are initial bounds. They do not predict decoder success. An application supplies its own verifier and can cancel the search. Decoding can alternate between success and failure as pixel boundaries change, so each sampled size is tested in descending order.

## UI and concurrency

The React hook calculates a pure result during rendering. An effect delivers fallback notifications after commit. The worker hook associates each reply with the current request and removes abandoned callbacks. A worker failure settles all outstanding requests and resets the singleton.

The playground invalidates the old result immediately on edits. A revision guard discards late reads and exports. An AbortController stops old logo searches. Copy and download unlock after the current scan matches the expected bytes. PDF controls reuse the same layout validation as the byte writer. UI theme changes only affect the editor.

## Export verification

The browser entry accepts a decoder and optional PDF renderer from the caller. A download with verification first reopens the Blob, then compares all decoded bytes. The standalone playground always uses this path. It lazily loads compressed, embedded PDF.js modules to render the actual content stream at the QR coordinates. The original Blob is retained until the end of the operation. A busy flag and a revision guard prevent duplicate or obsolete downloads. PDF.js and the readers remain development dependencies.

## Testing

Unit tests protect the public behavior, snapshots and invariants. Interoperability tests compare matrices and bytes with other encoders and decoders. Package tests install tarballs and verify TypeScript, SSR and export parity. Browser tests run the real editor, worker and generated integration samples. See [scan methodology](docs/scan-tests.md) for the limits of the decoder measurements.
