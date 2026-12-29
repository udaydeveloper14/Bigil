import { useRef } from 'react';
import { Camera } from 'lucide-react';

export const AVATAR_PRESETS = [
  { id: 'preset:copper', label: 'Copper', bg: '#C96442', fg: '#FFFFFF', ring: '#F4C5B4' },
  { id: 'preset:sage', label: 'Sage', bg: '#4E7C59', fg: '#FFFFFF', ring: '#B7D4BE' },
  { id: 'preset:ochre', label: 'Amber', bg: '#A67215', fg: '#FFFFFF', ring: '#EED6A1' },
  { id: 'preset:slate', label: 'Slate', bg: '#4D627E', fg: '#FFFFFF', ring: '#C0CCE0' },
  { id: 'preset:plum', label: 'Plum', bg: '#7D4E63', fg: '#FFFFFF', ring: '#DFC3CF' },
  { id: 'preset:espresso', label: 'Ink', bg: '#2C2A27', fg: '#F5F4EE', ring: '#9F9B92' },
] as const;

export function getInitials(name?: string, email?: string): string {
  const source = (name || email || 'B').trim();
  const parts = source.split(/[\s.@_-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => {
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function ProfileAvatar({
  avatarUrl,
  name,
  email,
  size = 52,
  className = '',
}: {
  avatarUrl?: string;
  name?: string;
  email?: string;
  size?: number;
  className?: string;
}) {
  if (avatarUrl?.startsWith('data:image/') || avatarUrl?.startsWith('http')) {
    return (
      <img
        src={avatarUrl}
        alt={name || 'Profile avatar'}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover border border-[var(--surface-border-strong)] shrink-0 ${className}`}
      />
    );
  }

  const preset = AVATAR_PRESETS.find((p) => p.id === avatarUrl) ?? AVATAR_PRESETS[0];
  const initials = getInitials(name, email);

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: preset.bg,
        color: preset.fg,
        boxShadow: `inset 0 2px 0 ${preset.ring}55`,
        fontSize: Math.round(size * 0.36),
      }}
      className={`rounded-full flex items-center justify-center font-serif-display font-semibold shrink-0 select-none ${className}`}
      aria-label={name || 'Profile avatar'}
    >
      {initials}
    </div>
  );
}

export function AvatarPicker({
  value,
  name,
  email,
  onChange,
}: {
  value?: string;
  name?: string;
  email?: string;
  onChange: (next: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      onChange(dataUrl);
    } catch {
      // Ignore bad image
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3.5">
        <div className="relative">
          <ProfileAvatar avatarUrl={value} name={name} email={email} size={64} />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Upload profile photo"
            className="btn-apple-primary absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="btn-apple-glass px-3.5 py-1.5 rounded-full text-xs font-medium min-h-[36px]"
          >
            Upload photo
          </button>
          <p className="text-[11px] text-[var(--text-muted)]">Or pick a colour monogram below.</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFile(e)}
          className="hidden"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {AVATAR_PRESETS.map((p) => {
          const active = value === p.id || (!value && p.id === 'preset:copper');
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.id)}
              title={p.label}
              aria-label={`${p.label} avatar`}
              style={{ backgroundColor: p.bg, color: p.fg }}
              className={`w-9 h-9 rounded-full font-serif-display text-xs font-semibold flex items-center justify-center transition-transform ${
                active ? 'ring-2 ring-offset-2 ring-[var(--accent)] ring-offset-[var(--bg)] scale-105' : 'opacity-85 hover:opacity-100'
              }`}
            >
              {getInitials(name, email)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
