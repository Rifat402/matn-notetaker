package app.matn.shamela.http;

import app.matn.shamela.library.LibraryService;
import app.matn.shamela.library.NotInLibraryException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import java.io.IOException;
import java.io.OutputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Routes:
 *   GET /health                    — the library is readable
 *   GET /books?q=&limit=           — search downloaded books
 *   GET /books/{id}/pages/{page}   — one page, in the notebook's ShamelaPage shape
 *   GET /books/{id}/pages?from=&count= — consecutive pages, for copying a whole book
 */
public final class LibraryHandler implements HttpHandler {

  private static final Logger LOG = Logger.getLogger(LibraryHandler.class.getName());
  private static final Pattern PAGE_PATH = Pattern.compile("^/books/(\\d{1,9})/pages/(\\d{1,9})$");
  private static final Pattern PAGES_PATH = Pattern.compile("^/books/(\\d{1,9})/pages$");
  private static final int DEFAULT_LIMIT = 30;
  private static final int MAX_LIMIT = 100;
  private static final int DEFAULT_PAGE_COUNT = 100;
  private static final int MAX_PAGE_COUNT = 200;
  private static final int MAX_PAGE_INDEX = 1_000_000;
  private static final int MAX_QUERY_LENGTH = 200;

  private final LibraryService library;
  private final ObjectMapper json = new ObjectMapper();

  public LibraryHandler(LibraryService library) {
    this.library = library;
  }

  @Override
  public void handle(HttpExchange exchange) throws IOException {
    try {
      if (!"GET".equals(exchange.getRequestMethod())) {
        send(exchange, 405, Map.of("message", "Only GET is supported"));
        return;
      }
      route(exchange);
    } catch (NotInLibraryException error) {
      send(exchange, 404, Map.of("message", error.getMessage()));
    } catch (IllegalArgumentException error) {
      send(exchange, 400, Map.of("message", error.getMessage()));
    } catch (RuntimeException error) {
      LOG.log(Level.SEVERE, "Request failed: " + exchange.getRequestURI(), error);
      send(exchange, 500, Map.of("message", "The library could not be read"));
    } finally {
      exchange.close();
    }
  }

  private void route(HttpExchange exchange) throws IOException {
    String path = exchange.getRequestURI().getPath();
    Matcher page = PAGE_PATH.matcher(path);
    Matcher pages = PAGES_PATH.matcher(path);
    if (page.matches()) {
      send(exchange, 200, library.page(Integer.parseInt(page.group(1)), Integer.parseInt(page.group(2))));
    } else if (pages.matches()) {
      Map<String, String> query = queryParameters(exchange.getRequestURI().getRawQuery());
      int from = boundedInt(query, "from", 1, 1, MAX_PAGE_INDEX);
      int count = boundedInt(query, "count", DEFAULT_PAGE_COUNT, 1, MAX_PAGE_COUNT);
      send(exchange, 200, Map.of("pages", library.pages(Integer.parseInt(pages.group(1)), from, count)));
    } else if (path.equals("/books")) {
      Map<String, String> query = queryParameters(exchange.getRequestURI().getRawQuery());
      send(exchange, 200, Map.of("items", library.search(searchText(query), boundedInt(query, "limit", DEFAULT_LIMIT, 1, MAX_LIMIT))));
    } else if (path.equals("/health")) {
      send(exchange, 200, Map.of("status", "ok", "downloadedBooks", library.downloadedCount()));
    } else {
      send(exchange, 404, Map.of("message", "Not found"));
    }
  }

  private static String searchText(Map<String, String> query) {
    String text = query.getOrDefault("q", "");
    if (text.length() > MAX_QUERY_LENGTH) throw new IllegalArgumentException("q is too long");
    return text;
  }

  private static int boundedInt(Map<String, String> query, String name, int fallback, int min, int max) {
    String raw = query.get(name);
    if (raw == null) return fallback;
    try {
      int value = Integer.parseInt(raw);
      if (value < min || value > max) throw new IllegalArgumentException(name + " must be " + min + "–" + max);
      return value;
    } catch (NumberFormatException error) {
      throw new IllegalArgumentException(name + " must be a number");
    }
  }

  static Map<String, String> queryParameters(String rawQuery) {
    Map<String, String> parameters = new HashMap<>();
    if (rawQuery == null || rawQuery.isEmpty()) return parameters;
    for (String pair : rawQuery.split("&")) {
      String[] parts = pair.split("=", 2);
      String name = URLDecoder.decode(parts[0], StandardCharsets.UTF_8);
      String value = parts.length > 1 ? URLDecoder.decode(parts[1], StandardCharsets.UTF_8) : "";
      parameters.putIfAbsent(name, value);
    }
    return parameters;
  }

  private void send(HttpExchange exchange, int status, Object body) throws IOException {
    byte[] bytes = json.writeValueAsBytes(body);
    exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
    exchange.sendResponseHeaders(status, bytes.length);
    try (OutputStream out = exchange.getResponseBody()) {
      out.write(bytes);
    }
  }
}
