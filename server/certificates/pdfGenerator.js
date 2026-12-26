import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import QRCode from 'qrcode';

export const DISCLAIMER_AR =
  'شهادة صادرة عن منصة سيميولار بناءً على تقييم إلكتروني موثق — ليست درجة أكاديمية معتمدة جامعيًا.';
export const DISCLAIMER_EN =
  'Platform-issued verified assessment credential by SIMULAR. This is not an accredited academic degree.';
export const DEV_PREVIEW_WATERMARK = 'DEVELOPMENT PREVIEW — NOT A VALID CREDENTIAL';

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatArabicBidi(str) {
  return escapeHtml(str).replace(
    /([A-Za-z][A-Za-z0-9()_+\-/ ]*[A-Za-z0-9)]|≥\s?\d+%|&gt;=\s?\d+%)/g,
    '<bdi dir="ltr" style="unicode-bidi: isolate;">$1</bdi>'
  );
}

export async function generateVerifyQrSvg(verifyUrl) {
  return QRCode.toString(String(verifyUrl || ''), {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 128,
    color: {
      dark: '#1B4965',
      light: '#FAF8F4',
    },
  });
}

export function buildCertificateHtml(cert, { verifyUrl, qrSvg }) {
  const issuedDate = cert.issuedAt ? new Date(cert.issuedAt).toISOString().slice(0, 10) : '';
  const sigPreview = String(cert.signatureB64 || '').slice(0, 28);
  const categoryLabelAr =
    cert.category === 'course_completion'
      ? 'شهادة إتمام مسار'
      : cert.category === 'skill_certification'
      ? 'شهادة مهارة موثقة'
      : 'شهادة إنجاز';
  const categoryLabelEn =
    cert.category === 'course_completion'
      ? 'Course Completion Certificate'
      : cert.category === 'skill_certification'
      ? 'Skill Certification'
      : 'Achievement Certificate';

  const watermarkHtml = cert.isDevelopmentPreview
    ? `<div class="watermark">${escapeHtml(DEV_PREVIEW_WATERMARK)}</div>`
    : '';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(cert.certificateId)} — SIMULAR</title>
<style>
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 297mm;
    height: 210mm;
    background: #FAF8F4;
    color: #162127;
    font-family: "Segoe UI", "Tahoma", "Arial", "Noto Sans Arabic", sans-serif;
    overflow: hidden;
  }
  .sheet {
    position: relative;
    width: 297mm;
    height: 210mm;
    padding: 12mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .frame {
    position: relative;
    flex: 1;
    border: 2.5pt solid #1B4965;
    outline: 1pt solid #B4843E;
    outline-offset: -4mm;
    padding: 10mm 14mm;
    background: #FAF8F4;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .watermark {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    transform: rotate(-16deg);
    font-size: 21pt;
    font-weight: 800;
    letter-spacing: 1.5pt;
    color: rgba(185, 28, 28, 0.13);
    pointer-events: none;
    text-align: center;
    padding-inline: 18mm;
    z-index: 2;
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 1pt solid #D9D2C5;
    padding-bottom: 5mm;
    position: relative;
    z-index: 3;
  }
  .brand-ar { font-size: 20pt; font-weight: 800; color: #1B4965; margin: 0; }
  .brand-sub { font-size: 9.5pt; color: #52616B; margin-top: 1.5mm; }
  .cat-pill {
    display: inline-block;
    border: 1pt solid #B4843E;
    color: #8A6228;
    background: #F4EFE4;
    padding: 2mm 4.5mm;
    border-radius: 3mm;
    font-size: 9pt;
    font-weight: 700;
    text-align: center;
  }
  .body {
    text-align: center;
    margin: auto 0;
    position: relative;
    z-index: 3;
  }
  .intro-ar { font-size: 11.5pt; color: #52616B; margin: 0 0 3mm; }
  .recipient {
    font-size: 28pt;
    font-weight: 800;
    color: #162127;
    margin: 0 0 3mm;
    border-bottom: 1.5pt solid #B4843E;
    display: inline-block;
    padding: 0 10mm 2mm;
  }
  .title-ar { font-size: 18pt; font-weight: 700; color: #1B4965; margin: 3mm 0 1.5mm; }
  .title-en { font-size: 13pt; font-weight: 600; color: #334E5E; margin: 0 0 4mm; direction: ltr; }
  .criteria {
    font-size: 9.5pt;
    color: #465661;
    max-width: 210mm;
    margin: 0 auto;
    line-height: 1.55;
  }
  .bottom {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 8mm;
    border-top: 1pt solid #D9D2C5;
    padding-top: 5mm;
    position: relative;
    z-index: 3;
  }
  .meta {
    font-size: 8.2pt;
    color: #465661;
    line-height: 1.6;
  }
  .mono { font-family: "JetBrains Mono", "Consolas", monospace; direction: ltr; unicode-bidi: isolate; color: #1B4965; font-weight: 600; }
  .qr-box {
    display: flex;
    align-items: center;
    gap: 4mm;
    border: 1pt solid #D9D2C5;
    background: #FFFFFF;
    padding: 2.5mm;
    border-radius: 2mm;
  }
  .qr-box svg { width: 24mm; height: 24mm; display: block; }
  .disclaimers {
    margin-top: 3mm;
    text-align: center;
    font-size: 7.4pt;
    color: #6B7280;
    line-height: 1.45;
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="frame">
      ${watermarkHtml}
      <div class="top">
        <div>
          <div class="brand-ar">سيميولار — SIMULAR</div>
          <div class="brand-sub">مختبر علوم الحاسب التفاعلي | Interactive Computer Science Lab</div>
        </div>
        <div class="cat-pill">
          <div>${escapeHtml(categoryLabelAr)}</div>
          <div dir="ltr" style="font-size: 7.8pt; font-weight: 600;">${escapeHtml(categoryLabelEn)}</div>
        </div>
      </div>

      <div class="body">
        <p class="intro-ar">تشهد منصة سيميولار بأن المتعلّم(ة)</p>
        <div class="recipient">${escapeHtml(cert.recipientDisplayName)}</div>
        <div class="title-ar">${escapeHtml(cert.titleAr)}</div>
        <div class="title-en">${escapeHtml(cert.titleEn)}</div>
        <p class="criteria">
          ${formatArabicBidi(cert.criteriaSummaryAr || '')}
          <br />
          <span dir="ltr">${escapeHtml(cert.criteriaSummaryEn || '')}</span>
        </p>
      </div>

      <div>
        <div class="bottom">
          <div class="meta">
            <div>معرّف الشهادة: <span class="mono">${escapeHtml(cert.certificateId)}</span></div>
            <div>تاريخ الإصدار: <span class="mono">${escapeHtml(issuedDate)}</span> • إصدار المعايير: <span class="mono">v${escapeHtml(cert.criteriaVersion)}</span></div>
            <div>التوقيع الرقمي (Ed25519): <span class="mono">${escapeHtml(cert.keyId)}</span> • <span class="mono">${escapeHtml(sigPreview)}…</span></div>
            <div>التحقق: <span class="mono">${escapeHtml(verifyUrl)}</span></div>
          </div>
          <div class="qr-box">
            ${qrSvg}
            <div style="font-size: 7.5pt; color: #52616B; text-align: center; max-width: 24mm;">
              امسح للتحقق<br />
              <span dir="ltr">Scan to verify</span>
            </div>
          </div>
        </div>
        <div class="disclaimers">
          <div>${escapeHtml(DISCLAIMER_AR)}</div>
          <div dir="ltr">${escapeHtml(DISCLAIMER_EN)}</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function findChromiumExecutable() {
  const candidates = [
    process.env.CERT_PDF_CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

export async function renderCertificatePdf(cert, { verifyUrl, chromePath = null } = {}) {
  const exe = chromePath || findChromiumExecutable();
  if (!exe) {
    return {
      ok: false,
      status: 503,
      errorCode: 'PDF_RENDERER_UNAVAILABLE',
      message: 'No headless Chromium/Edge renderer available on this host.',
    };
  }

  const qrSvg = await generateVerifyQrSvg(verifyUrl);
  const html = buildCertificateHtml(cert, { verifyUrl, qrSvg });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'simular-cert-pdf-'));
  const htmlPath = path.join(tmpDir, 'certificate.html');
  const pdfPath = path.join(tmpDir, 'certificate.pdf');

  try {
    fs.writeFileSync(htmlPath, html, 'utf8');
    const fileUrl = `file:///${htmlPath.replaceAll('\\', '/')}`;
    const res = spawnSync(
      exe,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--no-pdf-header-footer',
        `--print-to-pdf=${pdfPath}`,
        fileUrl,
      ],
      { encoding: 'utf8', timeout: 20000, windowsHide: true }
    );

    if (res.error || !fs.existsSync(pdfPath)) {
      return {
        ok: false,
        status: 500,
        errorCode: 'PDF_RENDER_FAILED',
        message: res.error?.message || 'Headless PDF renderer did not produce a PDF file.',
      };
    }

    const pdfBuffer = fs.readFileSync(pdfPath);
    if (!pdfBuffer.subarray(0, 5).toString('ascii').startsWith('%PDF-')) {
      return {
        ok: false,
        status: 500,
        errorCode: 'PDF_INVALID_OUTPUT',
        message: 'Generated output is not a valid PDF document.',
      };
    }

    return { ok: true, pdfBuffer, qrSvg, html };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup race
    }
  }
}
