import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseShamelaPage } from './shamela-page.parser.js';
import { ShamelaUnavailableError } from './shamela.errors.js';

const fixture = readFileSync(
  join(import.meta.dirname, '..', '..', 'test', 'fixtures', 'shamela-page.html'),
  'utf8',
);

describe('parseShamelaPage', () => {
  const page = parseShamelaPage(fixture, 1234, 2);

  it('reads the book details', () => {
    expect(page.title).toBe('كتاب متن تجريبي');
    expect(page.author).toEqual({ name: 'مؤلف تجريبي', shamelaAuthorId: 223 });
    expect(page.publisher).toBe('دار الاختبار، بيروت');
  });

  it('reads the page position', () => {
    expect(page.pageIndex).toBe(2);
    expect(page.pageCount).toBe(12);
    expect(page.volume).toBe('1');
    expect(page.printedPage).toBe(5);
  });

  it('keeps one line per paragraph and line break and drops reader chrome', () => {
    expect(page.body).toBe(
      'بَابُ الْمِيَاهِ\nقَالَ اللَّهُ تَعَالَى:\nوَأَنْزَلْنَا مِنَ السَّمَاءِ مَاءً طَهُورًا',
    );
  });

  it('separates footnotes from the matn', () => {
    expect(page.footnotes).toBe('(١) سورة الفرقان: ٤٨.');
    expect(page.body).not.toContain('سورة الفرقان');
  });

  it('reads the nested table of contents and skips entries without a page', () => {
    expect(page.toc).toEqual([
      {
        title: '١ - كتاب الطهارة',
        pageIndex: 1,
        children: [
          { title: 'باب المياه', pageIndex: 2, children: [] },
          { title: 'باب الآنية', pageIndex: 4, children: [] },
        ],
      },
      { title: '٢ - كتاب الصلاة', pageIndex: 9, children: [] },
    ]);
  });

  it('treats a page without a "last page" link as the last page', () => {
    const lastPage = fixture.replace(/<a [^>]*aria-label="الصفحة الأخيرة"><\/a>/, '');
    expect(parseShamelaPage(lastPage, 1234, 12).pageCount).toBe(12);
  });

  it('rejects HTML that is not a reader page', () => {
    expect(() => parseShamelaPage('<html><body>blocked</body></html>', 1, 1)).toThrow(
      ShamelaUnavailableError,
    );
  });
});
