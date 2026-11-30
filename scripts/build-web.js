// renderer/index.html 을 웹 버전(dist-web/)으로 바꿔 복사합니다.
// 라이브러리 경로만 node_modules → cdnjs 로 바꿉니다.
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

let html = fs.readFileSync(path.join(root, 'renderer', 'index.html'), 'utf8')
  .split('../node_modules/pdfjs-dist/build/pdf.worker.min.js').join(PDFJS_WORKER)
  .split('../node_modules/pdfjs-dist/build/pdf.min.js').join(PDFJS)
  .split('../node_modules/exceljs/dist/exceljs.min.js').join(EXCELJS);
// pdf.js 워커를 스크립트로 함께 불러 CDN 워커 제한을 피함
const tag = `<script src="${PDFJS}"></script>`;
if (!html.includes(tag)) throw new Error('pdf.js 스크립트 태그를 찾지 못함');
html = html.replace(tag, `${tag}\n<script src="${PDFJS_WORKER}"></script>`);

fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('웹 버전을 만들었어요 →', out);
