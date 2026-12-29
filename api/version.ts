interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (data: unknown) => unknown };
}

// Lightweight version endpoint for Android APK & Web OTA checks
export default function handler(_req: unknown, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');
  return res.status(200).json({
    version: '3.0.0',
    versionCode: 3,
    minApkCode: 3,
    notes: 'Secure OpenRouter + NVIDIA failover AI proxy, SMS bank alert scanner, login-first onboarding, alignment polish, and live OTA updates.',
    updatedAt: new Date().toISOString(),
  });
}
