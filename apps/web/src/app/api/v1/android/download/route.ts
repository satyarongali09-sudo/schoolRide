import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { BRAND } from '@/lib/brand.config';

export const dynamic = 'force-dynamic';

const APK_FILENAME = 'SchoolRide-Android-QA.apk';
const APK_SHA256 = '25DB410BDCFE9C123EA5283EF603D9AD4FE07740E4A28B656212011F747446C6';

function resolveLocalApkPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'release/qa-candidate', APK_FILENAME),
    path.resolve(process.cwd(), '../../release/qa-candidate', APK_FILENAME),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function buildSetupGuideMarkdown(edition: string): string {
  const roleLabel = edition === 'parent' ? 'Parent & Guardian Companion' : 'Driver & Attendant Console';
  return [
    `# SchoolRide Android Setup Guide (${BRAND.apkVersion})`,
    '',
    `**Selected Edition:** ${roleLabel}`,
    `**Android Package ID:** \`${BRAND.androidPackage}\``,
    `**Universal QA APK SHA-256:** \`${APK_SHA256}\``,
    '**Supported ABIs:** `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64` (`minSdk 24`, `targetSdk 36`)',
    '',
    '## 1. Installing the APK',
    '1. Download `SchoolRide-Android-QA.apk` from your campus administrator, local build (`release/qa-candidate/SchoolRide-Android-QA.apk`), or GitHub Releases (`https://github.com/satyarongali09-sudo/schoolRide/releases`).',
    '2. Verify the SHA-256 checksum matches `' + APK_SHA256 + '`.',
    '3. On Android, allow installation from your browser/file manager ("Install unknown apps") or install via ADB:',
    '   ```bash',
    '   adb install -r SchoolRide-Android-QA.apk',
    '   ```',
    '',
    '## 2. Demo & Evaluation Credentials',
    '- **Offline Interactive Demo:** Tap **Offline Demo Preview** on the login screen to switch between **Parent**, **Driver**, and **Attendant** with zero cloud setup.',
    '- **Driver Account:** `driver@schoolride.in` / `SchoolRide@2026` (Shift PIN: `1234`)',
    '- **Attendant Account:** `attendant@schoolride.in` / `SchoolRide@2026`',
    '- **Parent Account:** `parent@schoolride.in` / `SchoolRide@2026`',
    '',
    '## 3. Enabling 1-Click Cloud APK Downloads on Vercel',
    '1. Upload `release/qa-candidate/SchoolRide-Android-QA.apk` as a Release asset on GitHub (`https://github.com/satyarongali09-sudo/schoolRide/releases/new`).',
    '2. Set `NEXT_PUBLIC_APK_DOWNLOAD_URL` in Vercel Environment Variables to that asset URL and redeploy.',
    '',
  ].join('\n');
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const edition = searchParams.get('edition') === 'parent' ? 'parent' : 'driver';
  const format = searchParams.get('format') || 'apk';

  if (format === 'setup') {
    const guide = buildSetupGuideMarkdown(edition);
    return new NextResponse(guide, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': 'attachment; filename="SchoolRide-Android-Setup-Guide.md"',
        'Cache-Control': 'no-store',
      },
    });
  }

  const configuredUrl = process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL?.trim();
  if (configuredUrl) {
    return NextResponse.redirect(configuredUrl, 302);
  }

  const localApk = resolveLocalApkPath();
  if (localApk) {
    const stat = fs.statSync(localApk);
    const stream = fs.createReadStream(localApk);
    const webStream = new ReadableStream({
      start(controller) {
        stream.on('data', (chunk) => controller.enqueue(chunk));
        stream.on('end', () => controller.close());
        stream.on('error', (err) => controller.error(err));
      },
      cancel() {
        stream.destroy();
      },
    });

    return new NextResponse(webStream, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': `attachment; filename="${APK_FILENAME}"`,
        'Content-Length': String(stat.size),
        'Cache-Control': 'no-store',
      },
    });
  }

  // Fallback when deployed to Vercel without NEXT_PUBLIC_APK_DOWNLOAD_URL configured:
  // Always deliver the actionable Android Setup Guide file rather than failing silently.
  const guide = buildSetupGuideMarkdown(edition);
  return new NextResponse(guide, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': 'attachment; filename="SchoolRide-Android-Setup-Guide.md"',
      'Cache-Control': 'no-store',
    },
  });
}
