import { renderNotebookDocument } from './notebook-document.template.js';

const notebook = { title: 'فوائد <الطهارة>', body: '', ownerName: 'Rifat', generatedAt: new Date('2026-12-28T10:00:00Z') };

describe('renderNotebookDocument', () => {
  it('prints the title, owner and date, escaping the title', () => {
    const html = renderNotebookDocument(notebook);
    expect(html).toContain('<h1 dir="auto">فوائد &lt;الطهارة&gt;</h1>');
    expect(html).toContain('Rifat · 2026-12-28');
  });

  it('renders the text as Markdown, as the preview does', () => {
    const html = renderNotebookDocument({ ...notebook, body: '## باب\n\n﴿الحمد لله﴾ __مهم__ <b>x</b>' });
    expect(html).toContain('<h2 dir="auto">باب</h2>');
    expect(html).toContain('﴿الحمد لله﴾ <u>مهم</u> &lt;b&gt;x&lt;/b&gt;');
  });

  it('prints links into the library as their words, since a PDF cannot open them', () => {
    const html = renderNotebookDocument({ ...notebook, body: '[الشرح، صفحة 3](/books/11111111-1111-4111-8111-111111111111/pages/3)' });
    expect(html).toContain('<span class="internal-link">الشرح، صفحة 3</span>');
    expect(html).not.toContain('href="/books');
  });

  it('carries its own font for the honorific characters, which Amiri lacks', () => {
    const html = renderNotebookDocument({ ...notebook, body: 'قال أبو هريرة \uFD41' });
    expect(html).toMatch(/@font-face \{ font-family: 'Matn Honorifics'; src: url\(data:font\/woff2;base64,[A-Za-z0-9+/]{1000,}={0,2}\)/);
    expect(html).toContain("font-family: 'Matn Honorifics', 'Amiri'");
  });

  it('says so when the notebook is empty', () => {
    expect(renderNotebookDocument({ ...notebook, body: '  \n' })).toContain('الدفتر فارغ.');
  });
});
