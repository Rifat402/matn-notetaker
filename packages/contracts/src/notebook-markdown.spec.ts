import { renderNotebookMarkdown } from './notebook-markdown.js';

describe('renderNotebookMarkdown', () => {
  it('renders Markdown, with __ as underline like in notes', () => {
    expect(renderNotebookMarkdown('# باب\n\n**عريض** و*مائل* و__مسطر__')).toBe(
      '<h1 dir="auto">باب</h1>\n<p dir="auto"><strong>عريض</strong> و<em>مائل</em> و<u>مسطر</u></p>\n',
    );
  });

  it('underlines inside other formatting, and formats inside an underline', () => {
    expect(renderNotebookMarkdown('**قال __ابن__ قدامة** و__هو **إمام**__')).toBe(
      '<p dir="auto"><strong>قال <u>ابن</u> قدامة</strong> و<u>هو <strong>إمام</strong></u></p>\n',
    );
  });

  it('leaves a lone __ or one around spaces as typed', () => {
    expect(renderNotebookMarkdown('a__b and __ c __')).toBe('<p dir="auto">a__b and __ c __</p>\n');
  });

  it('gives every block its own direction', () => {
    expect(renderNotebookMarkdown('- one\n- اثنان\n\n> قال')).toBe(
      '<ul>\n<li dir="auto">one</li>\n<li dir="auto">اثنان</li>\n</ul>\n<blockquote dir="auto">\n<p dir="auto">قال</p>\n</blockquote>\n',
    );
  });

  it('keeps line breaks as typed', () => {
    expect(renderNotebookMarkdown('سطر\nسطر')).toBe('<p dir="auto">سطر<br>\nسطر</p>\n');
  });

  it('shows raw HTML as text and refuses script links', () => {
    const html = renderNotebookMarkdown('<script>alert(1)</script> [x](javascript:alert(1))');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('href="javascript:');
  });

  it('opens links in a new tab', () => {
    expect(renderNotebookMarkdown('https://tanzil.net')).toContain(
      '<a href="https://tanzil.net" target="_blank" rel="noreferrer">https://tanzil.net</a>',
    );
  });
});

describe('links into the library', () => {
  const ID = '11111111-1111-4111-8111-111111111111';
  const text = `انظر [الشرح، صفحة 12](/books/${ID}/pages/12) و[موقع](https://example.com)`;

  it('opens library links in place, and web links beside the notebook', () => {
    const html = renderNotebookMarkdown(text);
    expect(html).toContain(`<a href="/books/${ID}/pages/12" data-internal="">الشرح، صفحة 12</a>`);
    expect(html).toContain('<a href="https://example.com" target="_blank" rel="noreferrer">موقع</a>');
  });

  it('writes library links as text where they cannot be followed, as in a PDF', () => {
    const html = renderNotebookMarkdown(text, { internalLinks: 'text' });
    expect(html).toContain('<span class="internal-link">الشرح، صفحة 12</span>');
    expect(html).toContain('href="https://example.com"');
  });
});
