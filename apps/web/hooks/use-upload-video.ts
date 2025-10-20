'use client';
import { useCallback, useMemo, useRef, useState } from 'react';
import { API_BASE } from '../constants';

export type UploadStatus =
  | 'idle'
  | 'validating'
  | 'uploading'
  | 'done'
  | 'error';

type Options = {
  token?: string | null;
  acceptMime?: string[]; // default: ['video/mp4']
  fieldName?: string; // default: 'file'
};

export function useUploadVideo(opts: Options = {}) {
  const { token, acceptMime = ['video/mp4'], fieldName = 'file' } = opts;

  const [status, setStatus] = useState<UploadStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const validate = useCallback(
    (file: File) => {
      if (!acceptMime.includes(file.type)) {
        return `Invalid file type. Allowed: ${acceptMime.join(', ')}`;
      }
      // Additional basic rule: must be .mp4 extension as well
      if (!file.name.toLowerCase().endsWith('.mp4')) {
        return 'Only .mp4 files are allowed.';
      }
      return null;
    },
    [acceptMime]
  );

  const upload = useCallback(
    async (
      file: File,
      meta?: { title?: string; description?: string; isPublic?: boolean }
    ) => {
      setError(null);
      setProgress(0);
      setStatus('validating');
      const validation = validate(file);
      if (validation) {
        setStatus('error');
        setError(validation);
        return;
      }

      setStatus('uploading');
      const form = new FormData();
      form.append(fieldName, file);
      if (meta?.title) form.append('title', meta.title);
      if (typeof meta?.isPublic === 'boolean')
        form.append('isPublic', String(meta.isPublic));
      if (typeof meta?.description === 'string')
        form.append('description', meta.description);

      // Use XHR for upload progress events
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        controllerRef.current = new AbortController();
        xhr.open('POST', `${API_BASE}/videos/upload`, true);
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setProgress(Math.round((e.loaded / e.total) * 100));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            setProgress(100);
            setStatus('done');
            resolve();
          } else {
            setStatus('error');
            setError(`Upload failed (${xhr.status}): ${xhr.statusText}`);
            reject(new Error(xhr.statusText));
          }
        };
        xhr.onerror = () => {
          setStatus('error');
          setError('Network error during upload.');
          reject(new Error('Network error'));
        };
        xhr.send(form);
      });
    },
    [fieldName, token, validate]
  );

  const abort = useCallback(() => {
    controllerRef.current?.abort();
    setStatus('idle');
    setProgress(0);
  }, []);

  const reset = useCallback(() => {
    setStatus('idle');
    setProgress(0);
    setError(null);
  }, []);

  return useMemo(
    () => ({ status, progress, error, upload, abort, reset }),
    [status, progress, error, upload, abort, reset]
  );
}
