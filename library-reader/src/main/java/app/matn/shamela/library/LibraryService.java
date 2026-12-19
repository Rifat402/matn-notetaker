package app.matn.shamela.library;

import app.matn.shamela.book.TocNode;
import app.matn.shamela.book.TocTree;
import app.matn.shamela.book.TocTree.Heading;
import app.matn.shamela.storage.BookFiles;
import app.matn.shamela.storage.BookFiles.PageLayout;
import app.matn.shamela.storage.BookFiles.PagePlacement;
import app.matn.shamela.storage.Catalog;
import app.matn.shamela.storage.CatalogBook;
import app.matn.shamela.storage.TextStore;
import app.matn.shamela.text.BookCard;
import app.matn.shamela.text.ShamelaText;
import app.matn.shamela.text.ShamelaText.PageText;
import app.matn.shamela.text.ShamelaText.RawPage;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Answers what the notebook asks: which books are here, and what is on their pages. */
public final class LibraryService {

  /** The whole table of contents comes with the first page, which every import reads first. */
  private static final int CONTENTS_PAGE = 1;
  private static final RawPage BLANK_PAGE = new RawPage("", null);

  private final Catalog catalog;
  private final BookFiles bookFiles;
  private final TextStore textStore;

  public LibraryService(Catalog catalog, BookFiles bookFiles, TextStore textStore) {
    this.catalog = catalog;
    this.bookFiles = bookFiles;
    this.textStore = textStore;
  }

  public List<LibraryBook> search(String query, int limit) {
    return BookSearch.search(catalog.books(), query, limit).stream()
        .map(book -> new LibraryBook(book.id(), book.title(), book.authorName()))
        .toList();
  }

  public long downloadedCount() {
    return catalog.books().stream().filter(CatalogBook::downloaded).count();
  }

  public LibraryPage page(int bookId, int pageIndex) {
    return pages(bookId, pageIndex, 1).getFirst();
  }

  /**
   * Up to `count` consecutive pages starting at `from`, stopping at the end
   * of the book. `from` itself must be a page of the book.
   */
  public List<LibraryPage> pages(int bookId, int from, int count) {
    CatalogBook book = catalog.find(bookId)
        .orElseThrow(() -> new NotInLibraryException("Book " + bookId + " is not in the Shamela catalog"));
    int to = Math.addExact(from, count) - 1;
    boolean withContents = from <= CONTENTS_PAGE && CONTENTS_PAGE <= to;
    PageLayout layout = bookFiles.read(bookId, from, to, withContents)
        .orElseThrow(() -> new NotInLibraryException("Book " + bookId + " is not downloaded in Shamela"));
    if (from < 1 || from > layout.pageCount()) {
      throw new NotInLibraryException("Book " + bookId + " has no page " + from);
    }
    int last = Math.min(to, layout.pageCount());
    BookDetails details = new BookDetails(
        book,
        textStore.bookCard(bookId).flatMap(BookCard::publisher).orElse(null),
        layout.pageCount(),
        withContents ? contents(bookId, layout.headings()) : List.of());
    Map<Integer, RawPage> texts = textStore.pages(bookId, from, last);
    List<LibraryPage> pages = new ArrayList<>(last - from + 1);
    for (int pageIndex = from; pageIndex <= last; pageIndex++) {
      // A page id with no text in the store is a blank page in the edition.
      pages.add(assemble(details, pageIndex, layout.placementOf(pageIndex), texts.getOrDefault(pageIndex, BLANK_PAGE)));
    }
    return pages;
  }

  /** What every page of one book shares. */
  private record BookDetails(CatalogBook book, String publisher, int pageCount, List<TocNode> contents) {}

  private static LibraryPage assemble(BookDetails details, int pageIndex, PagePlacement placement, RawPage raw) {
    CatalogBook book = details.book();
    PageText text = ShamelaText.page(raw, book.layerLabels());
    return new LibraryPage(
        book.id(),
        pageIndex,
        book.title(),
        author(book),
        details.publisher(),
        details.pageCount(),
        placement.volume(),
        placement.printedPage(),
        text.body(),
        text.footnotes(),
        pageIndex == CONTENTS_PAGE ? details.contents() : List.of());
  }

  private static LibraryPage.Author author(CatalogBook book) {
    return book.authorName() == null ? null : new LibraryPage.Author(book.authorId(), book.authorName());
  }

  private List<TocNode> contents(int bookId, List<Heading> headings) {
    return TocTree.build(headings, textStore.headingTitles(bookId));
  }
}
