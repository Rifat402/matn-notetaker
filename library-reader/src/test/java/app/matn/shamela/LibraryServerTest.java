package app.matn.shamela;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LibraryServerTest {

  @TempDir static Path library;
  private static LibraryServer server;
  private static final HttpClient HTTP = HttpClient.newHttpClient();
  private static final ObjectMapper JSON = new ObjectMapper();

  private record Reply(int status, JsonNode body) {}

  @BeforeAll
  static void start() throws Exception {
    FixtureLibrary.write(library);
    server = LibraryServer.start(new LibraryConfig(library, 0));
  }

  @AfterAll
  static void stop() {
    server.close();
  }

  private static Reply get(String path) throws Exception {
    HttpResponse<String> response = HTTP.send(
        HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + server.port() + path)).build(),
        HttpResponse.BodyHandlers.ofString());
    return new Reply(response.statusCode(), JSON.readTree(response.body()));
  }

  @Test
  void reportsHealthWithTheNumberOfDownloadedBooks() throws Exception {
    Reply reply = get("/health");
    assertEquals(200, reply.status());
    assertEquals(1, reply.body().get("downloadedBooks").asInt());
  }

  @Test
  void servesTheFirstPageWithBookDetailsAndTheWholeTableOfContents() throws Exception {
    JsonNode page = get("/books/11371/pages/1").body();
    assertEquals("متن الآجرومية", page.get("title").asText());
    assertEquals("ابن آجروم", page.at("/author/name").asText());
    assertEquals(900, page.at("/author/shamelaAuthorId").asInt());
    assertEquals("دار الصميعي", page.get("publisher").asText());
    assertEquals(3, page.get("pageCount").asInt());
    assertEquals("الكتاب: الآجرومية", page.get("body").asText());
    assertEquals("طبعة مصححة", page.get("footnotes").asText());
    assertEquals("باب الكلام", page.at("/toc/0/title").asText());
    assertEquals(2, page.at("/toc/0/pageIndex").asInt());
    assertEquals("أقسام الكلام", page.at("/toc/0/children/0/title").asText());
  }

  @Test
  void servesALaterPageWithItsPrintedPlaceAndCleanedText() throws Exception {
    JsonNode page = get("/books/11371/pages/2").body();
    assertEquals("1", page.get("volume").asText());
    assertEquals(5, page.get("printedPage").asInt());
    assertEquals("باب الكلام\nالكَلَامُ هُوَ اللَّفْظُ (١)", page.get("body").asText());
    assertEquals("(١) أي: المركب.\n\n[الشرح]\nمن الشرح", page.get("footnotes").asText());
    assertTrue(page.get("toc").isEmpty());
  }

  @Test
  void servesConsecutivePagesForCopyingAWholeBook() throws Exception {
    JsonNode pages = get("/books/11371/pages?from=2&count=50").body().get("pages");
    assertEquals(2, pages.size());
    assertEquals(2, pages.get(0).get("pageIndex").asInt());
    assertEquals("بَابُ الإِعْرَابِ", pages.get(1).get("body").asText());
    assertEquals(6, pages.get(1).get("printedPage").asInt());
    assertTrue(pages.get(0).get("toc").isEmpty());
  }

  @Test
  void includesTheContentsOnlyWithTheFirstPageOfABatch() throws Exception {
    JsonNode pages = get("/books/11371/pages?from=1&count=3").body().get("pages");
    assertEquals(3, pages.size());
    assertEquals("باب الكلام", pages.get(0).at("/toc/0/title").asText());
    assertTrue(pages.get(2).get("toc").isEmpty());
  }

  @Test
  void rejectsBatchesOutsideTheBookOrTooLarge() throws Exception {
    assertEquals(404, get("/books/11371/pages?from=4").status());
    assertEquals(400, get("/books/11371/pages?count=201").status());
    assertEquals(400, get("/books/11371/pages?from=0").status());
  }

  @Test
  void answers404ForBooksThatAreNotDownloadedAndPagesOutOfRange() throws Exception {
    assertEquals(404, get("/books/" + FixtureLibrary.CATALOG_ONLY_BOOK_ID + "/pages/1").status());
    assertEquals(404, get("/books/424242/pages/1").status());
    assertEquals(404, get("/books/11371/pages/4").status());
  }

  @Test
  void searchesDownloadedBooksOnly() throws Exception {
    String query = URLEncoder.encode("الاجروميه", StandardCharsets.UTF_8);
    JsonNode items = get("/books?q=" + query).body().get("items");
    assertEquals(1, items.size());
    assertEquals(11371, items.get(0).get("shamelaBookId").asInt());
    assertEquals("ابن آجروم", items.get(0).get("author").asText());
    assertEquals(0, get("/books?q=" + URLEncoder.encode("غير محمل", StandardCharsets.UTF_8)).body().get("items").size());
  }

  @Test
  void rejectsBadInput() throws Exception {
    assertEquals(400, get("/books?limit=0").status());
    assertEquals(400, get("/books?limit=abc").status());
    assertEquals(404, get("/elsewhere").status());
  }

  @Test
  void refusesToStartWithoutALibrary(@TempDir Path empty) {
    assertThrows(IllegalStateException.class, () -> LibraryServer.start(new LibraryConfig(empty, 0)));
  }
}
