package app.matn.shamela.storage;

import app.matn.shamela.book.TocTree.Heading;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * A downloaded book's own database, book/NNN/{id}.db, where NNN is the last
 * three digits of the id. It holds the page list (volume and printed page of
 * each page, ids 1…N) and the table-of-contents structure; the text itself is
 * in the Lucene store.
 */
public final class BookFiles {

  private final Path booksDir;

  public BookFiles(Path databaseDir) {
    this.booksDir = databaseDir.resolve("book");
  }

  /** Where one page sits in the printed edition. Either part may be unknown. */
  public record PagePlacement(String volume, Integer printedPage) {}

  /**
   * What the book database says about a run of pages and the book around
   * them. Pages missing from the database have no entry in `placements`.
   */
  public record PageLayout(int pageCount, Map<Integer, PagePlacement> placements, List<Heading> headings) {

    public PagePlacement placementOf(int pageIndex) {
      return placements.getOrDefault(pageIndex, UNKNOWN_PLACEMENT);
    }
  }

  private static final PagePlacement UNKNOWN_PLACEMENT = new PagePlacement(null, null);

  /**
   * Reads pages `from`…`to` with one connection. Empty when the book is not
   * downloaded. Headings are read only when asked for.
   */
  public Optional<PageLayout> read(int bookId, int from, int to, boolean withHeadings) {
    Path file = locate(bookId);
    if (!Files.isRegularFile(file)) return Optional.empty();
    try (Connection connection = Sqlite.openReadOnly(file)) {
      return Optional.of(
          new PageLayout(
              pageCount(connection),
              placements(connection, from, to),
              withHeadings ? headings(connection) : List.of()));
    } catch (SQLException error) {
      throw new IllegalStateException("Could not read book " + bookId, error);
    }
  }

  Path locate(int bookId) {
    return booksDir.resolve("%03d".formatted(bookId % 1000)).resolve(bookId + ".db");
  }

  private static int pageCount(Connection connection) throws SQLException {
    try (Statement statement = connection.createStatement();
        ResultSet row = statement.executeQuery("SELECT COALESCE(MAX(id), 0) FROM page")) {
      return row.next() ? row.getInt(1) : 0;
    }
  }

  private static Map<Integer, PagePlacement> placements(Connection connection, int from, int to) throws SQLException {
    try (PreparedStatement statement = connection.prepareStatement("SELECT id, part, page FROM page WHERE id BETWEEN ? AND ?")) {
      statement.setInt(1, from);
      statement.setInt(2, to);
      try (ResultSet rows = statement.executeQuery()) {
        Map<Integer, PagePlacement> placements = new HashMap<>();
        while (rows.next()) placements.put(rows.getInt("id"), placementOf(rows));
        return placements;
      }
    }
  }

  private static PagePlacement placementOf(ResultSet row) throws SQLException {
    String volume = row.getString("part");
    int printed = row.getInt("page");
    return new PagePlacement(blankToNull(volume), row.wasNull() ? null : printed);
  }

  private static List<Heading> headings(Connection connection) throws SQLException {
    try (Statement statement = connection.createStatement();
        ResultSet rows = statement.executeQuery("SELECT id, page, COALESCE(parent, 0) AS parent FROM title ORDER BY id")) {
      List<Heading> headings = new ArrayList<>();
      while (rows.next()) {
        headings.add(new Heading(rows.getInt("id"), rows.getInt("page"), rows.getInt("parent")));
      }
      return headings;
    }
  }

  private static String blankToNull(String value) {
    return value == null || value.isBlank() ? null : value.strip();
  }
}
