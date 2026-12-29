interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (data: unknown) => unknown };
}

// Lightweight version endpoint for Android APK & Web OTA checks
export default function handler(_req: unknown, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');
  return res.status(200).json({
    version: '4.0.0',
    versionCode: 4,
    minApkCode: 4,
    notes: 'Strict SMS spam/loan/EMI filter, Gemini-style AI chat, signup profile with avatar upload, mobile polish, 60fps scroll, and signed release APK.',
    updatedAt: new Date().toISOString(),
  });
}
