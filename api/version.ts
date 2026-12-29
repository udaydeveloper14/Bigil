interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (data: unknown) => unknown };
}

// Lightweight version endpoint for Android APK & Web OTA checks
export default function handler(_req: unknown, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');
  return res.status(200).json({
    version: '4.1.0',
    versionCode: 5,
    minApkCode: 4,
    notes: 'Strict per-account sign-out & account-switching isolation + clean Bigil AI fallback message.',
    updatedAt: new Date().toISOString(),
  });
}
