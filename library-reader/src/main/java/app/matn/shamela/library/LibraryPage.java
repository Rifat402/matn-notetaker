package app.matn.shamela.library;

import app.matn.shamela.book.TocNode;
import java.util.List;

/**
 * One page with the book details around it. The shape matches the notebook
 * backend's ShamelaPage, so the backend reads a local page exactly as it
 * reads one from shamela.ws.
 */
public record LibraryPage(
    int shamelaBookId,
    int pageIndex,
    String title,
    Author author,
    String publisher,
    int pageCount,
    String volume,
    Integer printedPage,
    String body,
    String footnotes,
    List<TocNode> toc) {

  public record Author(Integer shamelaAuthorId, String name) {}
}
