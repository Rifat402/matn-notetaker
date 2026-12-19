package app.matn.shamela;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

/** Where the Shamela `database` folder is and which port to listen on, from the environment. */
public record LibraryConfig(Path databaseDir, int port) {

  private static final String DEFAULT_DATABASE_DIR = "/shamela";
  private static final int DEFAULT_PORT = 8091;

  public static LibraryConfig fromEnvironment(Map<String, String> env) {
    Path databaseDir = Path.of(env.getOrDefault("SHAMELA_DATABASE_DIR", DEFAULT_DATABASE_DIR));
    int port = Integer.parseInt(env.getOrDefault("PORT", String.valueOf(DEFAULT_PORT)));
    return new LibraryConfig(databaseDir, port);
  }

  /** Fails fast, with a message a person can act on, when the folder is not a Shamela library. */
  public void requireLibrary() {
    Path master = databaseDir.resolve("master.db");
    if (!Files.isRegularFile(master)) {
      throw new IllegalStateException(
          "No Shamela library at " + databaseDir + ": expected master.db. Mount the 'database' folder of the Shamela 4 program.");
    }
  }
}
