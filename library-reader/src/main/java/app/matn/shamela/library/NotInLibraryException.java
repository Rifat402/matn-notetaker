package app.matn.shamela.library;

/** The book is not downloaded, or has no such page. */
public final class NotInLibraryException extends RuntimeException {

  public NotInLibraryException(String message) {
    super(message);
  }
}
