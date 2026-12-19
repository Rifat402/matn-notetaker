package app.matn.shamela.storage;

import app.matn.shamela.text.ShamelaText.RawPage;
import java.io.Closeable;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.apache.lucene.document.Document;
import org.apache.lucene.index.StoredFields;
import org.apache.lucene.index.Term;
import org.apache.lucene.search.IndexSearcher;
import org.apache.lucene.search.PrefixQuery;
import org.apache.lucene.search.ScoreDoc;
import org.apache.lucene.search.SearcherManager;
import org.apache.lucene.search.TermQuery;
import org.apache.lucene.search.TopDocs;
import org.apache.lucene.store.Directory;
import org.apache.lucene.store.NIOFSDirectory;

/**
 * The text of the library, in the Lucene indexes under store/. Documents are
 * keyed by an `id` term: "{book}-{page}" for pages, "{book}-{heading}" for
 * headings and "{book}" for the book's description card. Readers reopen when
 * the Shamela program adds books.
 */
public final class TextStore implements Closeable {

  private final Directory pageDirectory;
  private final Directory titleDirectory;
  private final Directory bookDirectory;
  private final SearcherManager pages;
  private final SearcherManager titles;
  private final SearcherManager books;

  public TextStore(Path databaseDir) throws IOException {
    Path store = databaseDir.resolve("store");
    // NIO rather than memory mapping: the library is usually a bind mount.
    pageDirectory = new NIOFSDirectory(store.resolve("page"));
    titleDirectory = new NIOFSDirectory(store.resolve("title"));
    bookDirectory = new NIOFSDirectory(store.resolve("book"));
    pages = new SearcherManager(pageDirectory, null);
    titles = new SearcherManager(titleDirectory, null);
    books = new SearcherManager(bookDirectory, null);
  }

  /** The stored text of pages `from`…`to`, with one searcher; pages with no text are left out. */
  public Map<Integer, RawPage> pages(int bookId, int from, int to) {
    return withSearcher(pages, searcher -> {
      Map<Integer, RawPage> found = new HashMap<>();
      for (int pageIndex = from; pageIndex <= to; pageIndex++) {
        int index = pageIndex;
        findById(searcher, bookId + "-" + index)
            .ifPresent(doc -> found.put(index, new RawPage(doc.get("body"), doc.get("foot"))));
      }
      return found;
    });
  }

  /**
   * Every heading text of a book by heading id, read with one prefix query
   * rather than a lookup per heading.
   */
  public Map<Integer, String> headingTitles(int bookId) {
    String prefix = bookId + "-";
    return withSearcher(titles, searcher -> {
      Map<Integer, String> found = new HashMap<>();
      PrefixQuery query = new PrefixQuery(new Term("id", prefix));
      int count = Math.max(1, searcher.count(query));
      StoredFields stored = searcher.storedFields();
      for (ScoreDoc hit : searcher.search(query, count).scoreDocs) {
        Document doc = stored.document(hit.doc, Set.of("id", "body"));
        String title = doc.get("body");
        if (title == null || title.isBlank()) continue;
        parseHeadingId(doc.get("id"), prefix).ifPresent(id -> found.put(id, title.strip()));
      }
      return found;
    });
  }

  private static Optional<Integer> parseHeadingId(String documentId, String prefix) {
    try {
      return Optional.of(Integer.parseInt(documentId.substring(prefix.length())));
    } catch (NumberFormatException error) {
      return Optional.empty();
    }
  }

  /** The book's description card: title, author, publisher, edition. */
  public Optional<String> bookCard(int bookId) {
    return withSearcher(books, searcher -> findById(searcher, String.valueOf(bookId)).map(doc -> doc.get("body_store")));
  }

  @Override
  public void close() throws IOException {
    pages.close();
    titles.close();
    books.close();
    pageDirectory.close();
    titleDirectory.close();
    bookDirectory.close();
  }

  @FunctionalInterface
  private interface SearcherFunction<T> {
    T apply(IndexSearcher searcher) throws IOException;
  }

  private static <T> T withSearcher(SearcherManager manager, SearcherFunction<T> work) {
    try {
      manager.maybeRefresh();
      IndexSearcher searcher = manager.acquire();
      try {
        return work.apply(searcher);
      } finally {
        manager.release(searcher);
      }
    } catch (IOException error) {
      throw new UncheckedIOException(error);
    }
  }

  private static Optional<Document> findById(IndexSearcher searcher, String id) throws IOException {
    TopDocs hits = searcher.search(new TermQuery(new Term("id", id)), 1);
    if (hits.scoreDocs.length == 0) return Optional.empty();
    return Optional.of(searcher.storedFields().document(hits.scoreDocs[0].doc));
  }
}
