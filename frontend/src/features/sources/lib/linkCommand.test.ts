import { findLinkCommand, matchingLinkCommands } from './linkCommand';

const at = (text: string) => findLinkCommand(text, text.length);

describe('findLinkCommand', () => {
  it('reads words of a title, and a page after a colon, in either script', () => {
    expect(at('انظر \\link.زاد المستقنع')).toMatchObject({ kind: 'link', start: 5, text: 'زاد المستقنع', page: null });
    expect(at('\\link.زاد:112')).toMatchObject({ kind: 'link', text: 'زاد', page: 112 });
    expect(at('\\كتاب.زاد : ١١٢')).toMatchObject({ kind: 'link', text: 'زاد', page: 112 });
    expect(at('\\دفتر."فوائد"')).toMatchObject({ kind: 'link', text: 'فوائد', page: null });
    expect(at('\\link.')).toMatchObject({ kind: 'link', text: '', page: null });
    expect(at('\\link.زاد:')).toMatchObject({ kind: 'link', text: 'زاد', page: null });
  });

  it('reads a page of this book, or this page when none is typed', () => {
    expect(at('\\page.40')).toMatchObject({ kind: 'page', page: 40 });
    expect(at('\\صفحة.٤٠')).toMatchObject({ kind: 'page', page: 40 });
    expect(at('\\page.')).toMatchObject({ kind: 'page', page: null });
    expect(at('\\page.forty')).toBeNull();
  });

  it('leaves source commands and plain text alone', () => {
    expect(at('\\quran.2:255')).toBeNull();
    expect(at('\\link')).toBeNull();
    expect(at('no command')).toBeNull();
  });
});

describe('matchingLinkCommands', () => {
  it('offers \\page only where there is a book page to link from', () => {
    expect(matchingLinkCommands('', { inBook: true }).map((c) => c.id)).toEqual(['link', 'page']);
    expect(matchingLinkCommands('', { inBook: false }).map((c) => c.id)).toEqual(['link']);
    expect(matchingLinkCommands('صف', { inBook: true }).map((c) => c.id)).toEqual(['page']);
    expect(matchingLinkCommands('bo', { inBook: true }).map((c) => c.id)).toEqual(['link']);
  });
});
