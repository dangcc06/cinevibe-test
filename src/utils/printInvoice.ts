/** Mở cửa sổ in với HTML đã style — tránh in cả khung modal/layout. */
export function printStyledHtml(title: string, bodyInnerHtml: string) {
  const w = window.open('', '_blank', 'width=720,height=900');
  if (!w) {
    window.print();
    return;
  }
  const doc = w.document;
  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8"/>
  <title>${escapeAttr(title)}</title>
  <style>
    @page { margin: 14mm; size: A4 portrait; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      color: #1a1a1a;
      margin: 0;
      padding: 24px 20px 40px;
      font-size: 13px;
      line-height: 1.45;
    }
    .brand {
      text-align: center;
      border-bottom: 2px solid #1677ff;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .brand h1 { margin: 0; font-size: 20px; letter-spacing: 0.06em; color: #1677ff; }
    .brand p { margin: 6px 0 0; color: #666; font-size: 12px; }
    .meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; font-size: 12px; color: #444; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; }
    th, td { border: 1px solid #d9d9d9; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #f0f5ff; font-weight: 600; font-size: 12px; }
    .num { text-align: right; white-space: nowrap; }
    .total-row td { font-weight: 700; font-size: 14px; border-top: 2px solid #1677ff; background: #fafafa; }
    .section-title { font-size: 13px; font-weight: 700; margin: 18px 0 8px; color: #1677ff; }
    .footer { margin-top: 28px; text-align: center; font-size: 11px; color: #888; }
  </style>
</head>
<body>
${bodyInnerHtml}
<div class="footer">Cảm ơn quý khách · Hóa đơn điện tử</div>
<script>window.onload=function(){window.focus();window.print();}</script>
</body>
</html>`);
  doc.close();
}

function escapeAttr(s: string) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}
