// renderer/ 화면을 웹 버전(dist-web/)으로 바꿔 복사합니다.
// - 라이브러리: node_modules → cdnjs
// - window.api: web/web-api.js (API 키 + localStorage)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist-web');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const CDN = 'https://cdnjs.cloudflare.com/ajax/libs';
const PDFJS = `${CDN}/pdf.js/3.11.174/pdf.min.js`;
const PDFJS_WORKER = `${CDN}/pdf.js/3.11.174/pdf.worker.min.js`;
const EXCELJS = `${CDN}/exceljs/4.4.0/exceljs.min.js`;
const H2C = `${CDN}/html2canvas/1.4.1/html2canvas.min.js`;
const JSPDF = `${CDN}/jspdf/2.5.1/jspdf.umd.min.js`;

function libs(s) {
  return s
    .split('../node_modules/pdfjs-dist/build/pdf.worker.min.js').join(PDFJS_WORKER)
    .split('../node_modules/pdfjs-dist/build/pdf.min.js').join(PDFJS)
    .split('../node_modules/exceljs/dist/exceljs.min.js').join(EXCELJS);
}
function must(s, needle, file) { if (!s.includes(needle)) throw new Error(`${file}: "${needle}" 를 찾지 못함`); return s; }

// 메인 화면
let index = fs.readFileSync(path.join(root, 'renderer', 'index.html'), 'utf8');
const csp = /<meta http-equiv="Content-Security-Policy"[^>]*>/;
must(index, 'http-equiv="Content-Security-Policy"', 'index.html');
index = index.replace(csp,
  `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'self' about: data: blob:; worker-src 'self' blob: https://cdnjs.cloudflare.com; connect-src 'self' https://api.anthropic.com https://api.openai.com https://cdnjs.cloudflare.com">`);
index = libs(index);
must(index, '</head>', 'index.html');
index = index.replace('</head>', `<script src="${H2C}"></script>\n<script src="${JSPDF}"></script>\n<script src="web-api.js"></script>\n</head>`);
fs.writeFileSync(path.join(out, 'index.html'), index);

// 시트 배치 화면 (pdf.js 워커를 스크립트로 함께 불러 CDN 워커 제한을 피함)
let sheet = libs(fs.readFileSync(path.join(root, 'renderer', 'sheet.html'), 'utf8'));
must(sheet, `<script src="${PDFJS}"></script>`, 'sheet.html');
sheet = sheet.replace(`<script src="${PDFJS}"></script>`, `<script src="${PDFJS}"></script>\n<script src="${PDFJS_WORKER}"></script>`);
fs.writeFileSync(path.join(out, 'sheet.html'), sheet);

fs.copyFileSync(path.join(root, 'web', 'web-api.js'), path.join(out, 'web-api.js'));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('웹 버전을 만들었어요 →', out);
