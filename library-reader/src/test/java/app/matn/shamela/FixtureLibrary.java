package app.matn.shamela;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import org.apache.lucene.analysis.standard.StandardAnalyzer;
import org.apache.lucene.document.Document;
import org.apache.lucene.document.Field;
import org.apache.lucene.document.StoredField;
import org.apache.lucene.document.StringField;
import org.apache.lucene.index.IndexWriter;
import org.apache.lucene.index.IndexWriterConfig;
import org.apache.lucene.store.FSDirectory;

/**
 * Writes a miniature Shamela 4 library with the same files, tables and index
 * fields as the real one: book 11371 (downloaded, three pages, two headings)
 * and book 999 (in the catalog only).
 */
final class FixtureLibrary {

  static final int BOOK_ID = 11371;
  static final int CATALOG_ONLY_BOOK_ID = 999;

  private FixtureLibrary() {}

  static void write(Path databaseDir) throws IOException, SQLException {
    writeMasterDb(databaseDir.resolve("master.db"));
    Path bookDb = databaseDir.resolve("book").resolve("371").resolve(BOOK_ID + ".db");
    Files.createDirectories(bookDb.getParent());
    writeBookDb(bookDb);
    writeIndex(databaseDir.resolve("store/page"),
        doc("11371-1", "body", null, "foot", "الكتاب: الآجرومية\r_________\rطبعة مصححة"),
        doc("11371-2", "body", "<span data-type=\"title\" id=toc-1>باب الكلام</span>\rالكَلَامُ هُوَ اللَّفْظُ (¬١)", "foot", "(¬١) أي: المركب.\r\r<s1>\rمن الشرح"),
        doc("11371-3", "body", "بَابُ الإِعْرَابِ", "foot", null));
    writeIndex(databaseDir.resolve("store/title"),
        doc("11371-1", "body", "باب الكلام", "foot", null),
        doc("11371-2", "body", "أقسام الكلام", "foot", null),
        doc("113710-1", "body", "عنوان من كتاب آخر", "foot", null));
    writeIndex(databaseDir.resolve("store/book"),
        doc("11371", "body_store", "الكتاب: الآجرومية\rالمؤلف: ابن آجروم\rالناشر: دار الصميعي", "foot", null));
  }

  private static void writeMasterDb(Path file) throws SQLException {
    try (Connection db = DriverManager.getConnection("jdbc:sqlite:" + file); Statement sql = db.createStatement()) {
      sql.execute("CREATE TABLE author (author_id INTEGER PRIMARY KEY, author_name TEXT, death_number INTEGER, death_text TEXT, alpha INTEGER)");
      sql.execute("CREATE TABLE book (book_id INTEGER PRIMARY KEY, book_name TEXT, main_author INTEGER, meta_data TEXT, major_ondisk INTEGER, hidden INTEGER)");
      sql.execute("INSERT INTO author VALUES (900, 'ابن آجروم', 723, '723', 1)");
      sql.execute("INSERT INTO book VALUES (11371, 'متن الآجرومية', 900, '{\"shorts\": {\"1\": \"[الشرح]\"}}', 1, 0)");
      sql.execute("INSERT INTO book VALUES (999, 'كتاب غير محمل', 900, NULL, NULL, 0)");
    }
  }

  private static void writeBookDb(Path file) throws SQLException {
    try (Connection db = DriverManager.getConnection("jdbc:sqlite:" + file); Statement sql = db.createStatement()) {
      sql.execute("CREATE TABLE page (id INTEGER PRIMARY KEY, part TEXT, page INTEGER, number INTEGER, services TEXT)");
      sql.execute("CREATE TABLE title (id INTEGER PRIMARY KEY, page INTEGER, parent INTEGER)");
      try (PreparedStatement page = db.prepareStatement("INSERT INTO page (id, part, page) VALUES (?, ?, ?)")) {
        insertPage(page, 1, null, null);
        insertPage(page, 2, "1", 5);
        insertPage(page, 3, "1", 6);
      }
      sql.execute("INSERT INTO title VALUES (1, 2, 0), (2, 2, 1)");
    }
  }

  private static void insertPage(PreparedStatement statement, int id, String part, Integer printed) throws SQLException {
    statement.setInt(1, id);
    statement.setString(2, part);
    statement.setObject(3, printed);
    statement.executeUpdate();
  }

  private static Document doc(String id, String firstField, String firstValue, String secondField, String secondValue) {
    Document document = new Document();
    document.add(new StringField("id", id, Field.Store.YES));
    if (firstValue != null) document.add(new StoredField(firstField, firstValue));
    if (secondValue != null) document.add(new StoredField(secondField, secondValue));
    return document;
  }

  private static void writeIndex(Path directory, Document... documents) throws IOException {
    Files.createDirectories(directory);
    try (FSDirectory dir = FSDirectory.open(directory);
        IndexWriter writer = new IndexWriter(dir, new IndexWriterConfig(new StandardAnalyzer()))) {
      for (Document document : documents) writer.addDocument(document);
    }
  }
}
