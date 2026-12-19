// A stand-in for shamela.ws in end-to-end tests: serves reader pages in the
// same markup as https://shamela.ws/book/{book}/{page}, so the real parser runs.
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 8090);

const BOOKS = {
  1: {
    title: 'متن الآجرومية',
    author: { id: 900, name: 'ابن آجروم' },
    pages: [
      'بسم الله الرحمن الرحيم',
      'الكَلَامُ هُوَ اللَّفْظُ المُرَكَّبُ المُفِيدُ بِالوَضْعِ\nوَأَقْسَامُهُ ثَلَاثَةٌ: اسْمٌ، وَفِعْلٌ، وَحَرْفٌ جَاءَ لِمَعْنًى',
      'بَابُ الإِعْرَابِ\nالإِعْرَابُ هُوَ تَغْيِيرُ أَوَاخِرِ الكَلِمِ لِاخْتِلَافِ العَوَامِلِ الدَّاخِلَةِ عَلَيْهَا',
    ],
    footnotes: { 2: '(١) أي: بالقصد.' },
    toc: [
      { title: 'باب الكلام', page: 2 },
      { title: 'باب الإعراب', page: 3 },
    ],
  },
};

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function renderPage(bookId, book, pageIndex) {
  const paragraphs = book.pages[pageIndex - 1]
    .split('\n')
    .map((line) => `<p>${escape(line)}<a href="#p1" class="btn_tag btn btn-sm"></a></p>`)
    .join('');
  const footnote = book.footnotes[pageIndex] ? `<div class="hamesh"><p>${escape(book.footnotes[pageIndex])}</p></div>` : '';
  const toc = book.toc
    .map((entry) => `<li>-<a href="https://shamela.ws/book/${bookId}/${entry.page}">${escape(entry.title)}</a></li>`)
    .join('');
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="citation_title" content="${escape(book.title)}"><meta name="citation_author" content="${escape(book.author.name)}">
</head><body><section class="page-head"><h1><a href="https://shamela.ws/book/${bookId}">${escape(book.title)}</a></h1>
<p class="page-sub">تأليف: <a href="https://shamela.ws/author/${book.author.id}">${escape(book.author.name)}</a></p></section>
<div class="container reader"><aside class="s-nav"><ul>${toc}</ul></aside>
<div class="reader-main"><div class="reader-bar"><div class="pager"><input type="hidden" id="fld_part_top" value="1">
<a href="https://shamela.ws/book/${bookId}/${book.pages.length}#p1" class="btn" aria-label="الصفحة الأخيرة"></a></div></div>
<article class="paper"><div class="nass" data-page-id="${pageIndex}" data-page-num="${pageIndex + 2}">${paragraphs}${footnote}</div></article>
</div></div></body></html>`;
}

const server = createServer((request, response) => {
  const match = /^\/book\/(\d+)\/(\d+)$/.exec(request.url ?? '');
  const book = match && BOOKS[match[1]];
  const pageIndex = match ? Number(match[2]) : 0;
  if (!book || pageIndex < 1 || pageIndex > book.pages.length) {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(renderPage(match[1], book, pageIndex));
});

server.listen(PORT, () => console.log(`Shamela stub listening on ${PORT}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
