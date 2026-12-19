package app.matn.shamela;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/** Container health check: exits 0 when /health answers 200. The runtime image has no curl. */
public final class HealthCheck {

  private HealthCheck() {}

  public static void main(String[] args) throws Exception {
    int port = LibraryConfig.fromEnvironment(System.getenv()).port();
    try (HttpClient client = HttpClient.newHttpClient()) {
      HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/health"))
          .timeout(Duration.ofSeconds(3))
          .build();
      int status = client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
      System.exit(status == 200 ? 0 : 1);
    }
  }
}
