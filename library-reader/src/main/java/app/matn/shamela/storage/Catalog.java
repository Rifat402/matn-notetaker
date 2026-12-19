package app.matn.shamela.storage;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The library catalog in master.db: every book Shamela knows, and which of
 * them are downloaded. Kept in memory and reloaded when master.db changes,
 * as it does while the Shamela program downloads books.
 */
public final class Catalog {

  private static final String QUERY =
      """
      SELECT b.book_id, b.book_name, b.main_author, a.author_name, b.meta_data,
             COALESCE(b.major_ondisk, 0) > 0 AS downloaded, COALESCE(b.hidden, 0) <> 0 AS hidden
      FROM book b LEFT JOIN author a ON a.author_id = b.main_author
      """;

  private final Path masterDb;
  private final ObjectMapper json = new ObjectMapper();
  private volatile Snapshot snapshot = new Snapshot(FileTime.fromMillis(0), Map.of());

  private record Snapshot(FileTime modified, Map<Integer, CatalogBook> books) {}

  public Catalog(Path databaseDir) {
    this.masterDb = databaseDir.resolve("master.db");
  }

  public Optional<CatalogBook> find(int bookId) {
    return Optional.ofNullable(current().books().get(bookId));
  }

  public List<CatalogBook> books() {
    return List.copyOf(current().books().values());
  }

  private Snapshot current() {
    FileTime modified = lastModified();
    Snapshot known = snapshot;
    if (modified.equals(known.modified())) return known;
    synchronized (this) {
      if (!modified.equals(snapshot.modified())) snapshot = new Snapshot(modified, load());
      return snapshot;
    }
  }

  private FileTime lastModified() {
    try {
      return Files.getLastModifiedTime(masterDb);
    } catch (IOException error) {
      throw new UncheckedIOException(error);
    }
  }

  private Map<Integer, CatalogBook> load() {
    try (Connection connection = Sqlite.openReadOnly(masterDb);
        Statement statement = connection.createStatement();
        ResultSet rows = statement.executeQuery(QUERY)) {
      Map<Integer, CatalogBook> books = new HashMap<>();
      while (rows.next()) {
        CatalogBook book = toBook(rows);
        books.put(book.id(), book);
      }
      return Map.copyOf(books);
    } catch (SQLException error) {
      throw new IllegalStateException("Could not read the Shamela catalog", error);
    }
  }

  private CatalogBook toBook(ResultSet row) throws SQLException {
    int rawAuthorId = row.getInt("main_author");
    Integer authorId = row.wasNull() || rawAuthorId == 0 ? null : rawAuthorId;
    return new CatalogBook(
        row.getInt("book_id"),
        row.getString("book_name"),
        authorId,
        row.getString("author_name"),
        layerLabels(row.getString("meta_data")),
        row.getBoolean("downloaded"),
        row.getBoolean("hidden"));
  }

  /** The "shorts" of a book's metadata: labels such as [التخريج] for footnote layers. */
  private Map<String, String> layerLabels(String metaData) {
    if (metaData == null || metaData.isBlank()) return Map.of();
    try {
      JsonNode shorts = json.readTree(metaData).path("shorts");
      Map<String, String> labels = new HashMap<>();
      shorts.properties().forEach(entry -> labels.put(entry.getKey(), entry.getValue().asText()));
      return Map.copyOf(labels);
    } catch (IOException error) {
      return Map.of();
    }
  }
}
