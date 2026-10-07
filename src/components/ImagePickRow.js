import { useEffect, useMemo } from 'react';
import { ImageIcon } from './Icons';

// Photo / logo row used on Register and Brand preferences. Shows the picked
// file (or the already-uploaded URL) and opens the file chooser on "Upload".
export default function ImagePickRow({ kind, title, hint, file, url, fallback, busy, onPick }) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  const src = preview || url;
  const thumbClass = `image-pick-thumb ${kind === 'logo' ? 'logo' : ''}`;

  return (
    <div className="image-pick">
      {src ? (
        <img src={src} alt="" className={thumbClass} />
      ) : (
        <span className={thumbClass}>{kind === 'logo' ? <ImageIcon /> : fallback}</span>
      )}
      <div>
        <div className="row-title">{title}</div>
        <div className="row-sub">{file ? `${file.name} · replace` : hint}</div>
      </div>
      <label className={`btn btn-xs btn-tinted ${busy ? 'disabled' : ''}`} style={{ height: 40 }}>
        {busy ? 'Uploading…' : src ? 'Replace' : 'Upload'}
        <input
          type="file"
          accept="image/*"
          hidden
          disabled={busy}
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (picked) onPick(picked);
          }}
        />
      </label>
    </div>
  );
}
