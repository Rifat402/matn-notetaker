package app.matn.shamela;

import app.matn.shamela.http.LibraryHandler;
import app.matn.shamela.library.LibraryService;
import app.matn.shamela.storage.BookFiles;
import app.matn.shamela.storage.Catalog;
import app.matn.shamela.storage.TextStore;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.logging.Logger;

/**
 * Serves a local Shamela 4 library to the notebook backend. It only reads:
 * the library stays the Shamela program's, and is mounted read-only.
 */
public final class LibraryServer implements AutoCloseable {

  private static final Logger LOG = Logger.getLogger(LibraryServer.class.getName());
  private static final int STOP_DELAY_SECONDS = 2;

  private final HttpServer server;
  private final TextStore textStore;
  private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

  private LibraryServer(HttpServer server, TextStore textStore) {
    this.server = server;
    this.textStore = textStore;
  }

  public static LibraryServer start(LibraryConfig config) throws IOException {
    config.requireLibrary();
    TextStore textStore = new TextStore(config.databaseDir());
    LibraryService library = new LibraryService(new Catalog(config.databaseDir()), new BookFiles(config.databaseDir()), textStore);
    HttpServer server = HttpServer.create(new InetSocketAddress(config.port()), 0);
    server.createContext("/", new LibraryHandler(library));
    LibraryServer running = new LibraryServer(server, textStore);
    server.setExecutor(running.executor);
    server.start();
    LOG.info("Serving the Shamela library at " + config.databaseDir() + " on port " + running.port());
    return running;
  }

  public int port() {
    return server.getAddress().getPort();
  }

  @Override
  public void close() {
    server.stop(STOP_DELAY_SECONDS);
    executor.close();
    try {
      textStore.close();
    } catch (IOException error) {
      throw new UncheckedIOException(error);
    }
  }

  public static void main(String[] args) throws IOException {
    LibraryServer server = start(LibraryConfig.fromEnvironment(System.getenv()));
    Runtime.getRuntime().addShutdownHook(new Thread(server::close, "shutdown"));
  }
}
