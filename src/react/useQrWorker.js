// src/react/useQrWorker.js
// React hook that computes QR codes in a Web Worker to avoid main-thread jank.
//
// When to use vs useQrCode:
//   - useQrCode: synchronous, zero overhead — use for v1-6 and non-animated UIs
//   - useQrWorker: async, off-thread — use when animating input or targeting v7-12
//     on low-end mobile where 10-15ms CPU time causes dropped frames
//
// @example
//   function MyQr({ url }) {
//     const { model, error, pending } = useQrWorker(url, { eccLevel: 'L', maxVersion: 10 });
//     if (pending) return <Skeleton />;
//     if (error)   return <p>{error.message}</p>;
//     return <canvas ref={canvasRef} />;  // render model in useEffect
//   }

import * as React from 'react';

let _worker = null;
const _callbacks = new Map();
let _nextId = 1;

/** Lazy-initialised shared worker instance. */
function getWorker() {
  if (!_worker) {
    _worker = new Worker(new URL('../worker/qr.worker.js', import.meta.url), { type: 'module' });
    _worker.onmessage = ({ data }) => {
      const cb = _callbacks.get(data.id);
      if (cb) {
        _callbacks.delete(data.id);
        cb(data);
      }
    };
    const current = _worker;
    current.onmessageerror = current.onerror = (e) => {
      failWorker(current, e);
    };
  }
  return _worker;
}

function failWorker(current, e) {
  if (current !== _worker) return;
  current.terminate();
  _worker = null;
  // Broadcast error to all pending callbacks
  for (const [id, cb] of _callbacks) {
    _callbacks.delete(id);
    cb({ id, error: String(e) });
  }
}

/**
 * Computes a QR model off the main thread via a shared Web Worker.
 *
 * @param {string} value
 * @param {object} [opts]
 * @param {'L'|'M'|'Q'|'H'} [opts.eccLevel='M']
 * @param {number}  [opts.maxVersion=6]
 * @returns {{ model: object|null, error: Error|null, pending: boolean }}
 */
export function useQrWorker(value, { eccLevel = 'M', maxVersion = 6 } = {}) {
  const [reply, setReply] = React.useState(null);
  const request = React.useMemo(
    () => ({ value, eccLevel, maxVersion }),
    [value, eccLevel, maxVersion],
  );

  React.useEffect(() => {
    if (!request.value) return;
    const setState = (state) => setReply({ request, state });
    const id = _nextId++;

    _callbacks.set(id, ({ model, error }) => {
      if (error) {
        setState({ model: null, error: new Error(error), pending: false });
      } else {
        setState({ model, error: null, pending: false });
      }
    });

    try {
      getWorker().postMessage({ id, ...request });
    } catch (error) {
      if (_worker) failWorker(_worker, error);
      else {
        _callbacks.delete(id);
        setState({ model: null, error, pending: false });
      }
    }

    return () => {
      _callbacks.delete(id);
    };
  }, [request]);

  // Never expose an old matrix for the render before the new effect starts.
  if (reply?.request === request) return reply.state;
  return { model: null, error: null, pending: !!value };
}
