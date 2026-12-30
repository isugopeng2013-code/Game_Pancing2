export interface AvatarPreset {
  id: string;
  label: string;
  url: string;
}

function makeAnglerSvgDataUrl(
  bgTop: string,
  bgBottom: string,
  accent: string,
  hatColor: string,
  shirtColor: string,
  skinColor: string,
  female = false
): string {
  const hair = female
    ? `<path d="M30 46c0-14 8-24 18-24s18 10 18 24v18h-8V46c0-8-4-14-10-14s-10 6-10 14v18h-8z" fill="#1e1b18"/>`
    : `<path d="M32 42c0-11 7-19 16-19s16 8 16 19v5H32z" fill="#1f1b18"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBottom}"/>
      </linearGradient>
    </defs>
    <rect width="96" height="96" rx="18" fill="url(#bg)"/>
    <circle cx="48" cy="48" r="41" fill="none" stroke="${accent}" stroke-width="2" stroke-opacity="0.45"/>
    <path d="M16 96c2-18 15-26 32-26s30 8 32 26z" fill="${shirtColor}"/>
    <path d="M34 72l14 14 14-14" fill="none" stroke="${accent}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="42" y="59" width="12" height="14" rx="5" fill="${skinColor}"/>
    ${hair}
    <ellipse cx="48" cy="46" rx="15" ry="17" fill="${skinColor}"/>
    <circle cx="42" cy="45" r="2.2" fill="#1d1b18"/>
    <circle cx="54" cy="45" r="2.2" fill="#1d1b18"/>
    <path d="M42 54c3.5 3 8.5 3 12 0" fill="none" stroke="#5a3423" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M24 35h48c-2-10-12-16-24-16S26 25 24 35z" fill="${hatColor}"/>
    <ellipse cx="48" cy="35" rx="28" ry="4.5" fill="${hatColor}"/>
    <ellipse cx="48" cy="34.5" rx="19" ry="2.2" fill="${accent}" fill-opacity="0.85"/>
    <path d="M72 80l12-40" stroke="#e9c873" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M84 40c2 8 1 18-4 28" fill="none" stroke="#d8f5e5" stroke-width="1.2" stroke-opacity="0.8"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'joran_emas',
    label: 'Joran Emas',
    url: makeAnglerSvgDataUrl('#1e3326', '#0e1912', '#f0cb78', '#4f5a44', '#2c4334', '#c58d63'),
  },
  {
    id: 'kapten_kinta',
    label: 'Kapten Kinta',
    url: makeAnglerSvgDataUrl('#16313a', '#0c1a20', '#5fe0d4', '#2c4f5c', '#1e3c47', '#b47c54'),
  },
  {
    id: 'pendekar_reba',
    label: 'Pendekar Reba',
    url: makeAnglerSvgDataUrl('#352617', '#19120b', '#f2b85e', '#6d4b29', '#493524', '#ab724a'),
  },
  {
    id: 'wanita_sungai',
    label: 'Ratu Sungai',
    url: makeAnglerSvgDataUrl('#2d2238', '#140f1a', '#f2a8c2', '#5f4668', '#3e2d4a', '#cfa07b', true),
  },
  {
    id: 'rimba_hijau',
    label: 'Penjelajah Rimba',
    url: makeAnglerSvgDataUrl('#1d3828', '#0d1b13', '#8cf0b2', '#356042', '#26422f', '#bc855d'),
  },
  {
    id: 'toman_hunter',
    label: 'Pemburu Toman',
    url: makeAnglerSvgDataUrl('#3b1f1c', '#1a0d0c', '#f39883', '#522e2b', '#382220', '#a96f48'),
  },
  {
    id: 'udang_biru',
    label: 'Master Udang',
    url: makeAnglerSvgDataUrl('#1a2a44', '#0c1422', '#82c8ff', '#2c4a75', '#213654', '#c9936a', true),
  },
  {
    id: 'senja_perak',
    label: 'Legenda Senja',
    url: makeAnglerSvgDataUrl('#402a1d', '#1c110c', '#ffd68a', '#6b4730', '#4d3221', '#be875e'),
  },
];

export const DEFAULT_AVATAR_PRESET = AVATAR_PRESETS[0];
export const MAX_AVATAR_DATA_LENGTH = 16000;

export function getAvatarPresetUrl(presetId: string): string {
  return AVATAR_PRESETS.find((p) => p.id === presetId)?.url ?? DEFAULT_AVATAR_PRESET.url;
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 28);
}

/**
 * Resizes and compresses a user-selected image file into a compact square
 * Base64 JPEG Data URL so it fits safely inside Firestore docs and localStorage.
 */
export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Sila pilih fail gambar sahaja (JPG, PNG, atau WebP).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Saiz fail terlalu besar (maksimum 8 MB).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca fail gambar.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca fail gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak disokong.'));
    image.src = dataUrl;
  });

  const encode = (size: number, quality: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Pelayar tidak menyokong pemprosesan gambar.');
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', quality);
  };

  let compressed = encode(96, 0.72);
  if (compressed.length > MAX_AVATAR_DATA_LENGTH) {
    compressed = encode(80, 0.62);
  }
  if (compressed.length > MAX_AVATAR_DATA_LENGTH) {
    compressed = encode(64, 0.52);
  }
  if (compressed.length > MAX_AVATAR_DATA_LENGTH) {
    throw new Error('Gambar terlalu kompleks. Cuba gambar yang lebih ringkas.');
  }
  return compressed;
}
