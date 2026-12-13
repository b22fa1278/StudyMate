'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Файлыг шалгана: төрөл болон хэмжээ. Алдаатай бол монгол мессеж буцаана. */
export function validateImage(file: File, maxMb: number): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'Зөвхөн JPG, PNG, WEBP зураг оруулна уу.';
  if (file.size > maxMb * 1024 * 1024) return `Зургийн хэмжээ ${maxMb}MB-аас бага байх ёстой (одоо ${(file.size / 1024 / 1024).toFixed(1)}MB).`;
  return null;
}

/**
 * Supabase Storage руу зураг оруулах.
 * 1) Сонгосон зургийг серверт явуулахаас ӨМНӨ урьдчилан харуулна (URL.createObjectURL)
 * 2) Төрөл, хэмжээг клиент талд шалгана (bucket дээр ч мөн адил хязгаар тавьсан)
 * 3) «Хадгалах» дарахад bucket/<folder>/<timestamp>.<ext> руу оруулж нийтийн URL-ийг буцаана
 */
export default function ImageUpload({
  bucket,
  folder,
  currentUrl,
  maxMb,
  onSaved,
  shape = 'circle',
  label = 'Зураг',
}: {
  bucket: 'avatars' | 'template-covers';
  folder: string;
  currentUrl: string | null;
  maxMb: number;
  onSaved: (url: string | null) => Promise<void> | void;
  shape?: 'circle' | 'wide';
  label?: string;
}) {
  const supabase = createClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Санах ой цэвэрлэх
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  function pick(f: File | undefined) {
    if (!f) return;
    const err = validateImage(f, maxMb);
    setError(err);
    if (err) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function save() {
    if (!file) return;
    setBusy(true);
    const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
    const path = `${folder}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, cacheControl: '31536000' });
    if (upErr) {
      setBusy(false);
      return setError(mnError(upErr));
    }
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    await removeOld();
    await onSaved(data.publicUrl);
    setBusy(false);
    setFile(null);
    setPreview(null);
  }

  async function removeOld() {
    const marker = `/storage/v1/object/public/${bucket}/`;
    if (currentUrl?.includes(marker)) await supabase.storage.from(bucket).remove([currentUrl.split(marker)[1]]);
  }

  async function clear() {
    if (!window.confirm('Зургийг устгах уу?')) return;
    setBusy(true);
    await removeOld();
    await onSaved(null);
    setBusy(false);
  }

  const shown = preview ?? currentUrl;
  const box = shape === 'circle' ? 'h-20 w-20 rounded-full' : 'aspect-[16/7] w-full rounded-xl';

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] text-muted">{label}</span>
      <div className={`flex gap-4 ${shape === 'circle' ? 'items-center' : 'flex-col'}`}>
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files[0]);
          }}
          className={`${box} relative grid shrink-0 place-items-center overflow-hidden border border-dashed border-fieldline bg-field text-muted hover:border-accent`}
          aria-label="Зураг сонгох"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shown ? <img src={shown} alt="Урьдчилан харах" className="h-full w-full object-cover" /> : <ImagePlus size={22} aria-hidden="true" />}
          {preview && <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-[10px] text-white">Урьдчилан харах</span>}
        </button>
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted">JPG, PNG, WEBP · {maxMb}MB хүртэл. Чирж оруулж болно.</p>
          <div className="flex flex-wrap gap-2">
            {file ? (
              <>
                <button type="button" className="btn btn-primary h-9" onClick={save} disabled={busy}>
                  <Upload size={14} /> {busy ? 'Оруулж байна…' : 'Хадгалах'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline h-9"
                  onClick={() => {
                    setFile(null);
                    setPreview(null);
                  }}
                >
                  Болих
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-outline h-9" onClick={() => input.current?.click()}>
                  <ImagePlus size={14} /> Сонгох
                </button>
                {currentUrl && (
                  <button type="button" className="btn btn-danger h-9" onClick={clear} disabled={busy}>
                    <Trash2 size={14} /> Устгах
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} className="hidden" onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }} />
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
