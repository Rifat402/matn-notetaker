package app.matn.shamela.text;

import java.util.Optional;

/**
 * Reads labelled lines from a Shamela book card, such as
 * "الناشر: دار السميعي - الرياض".
 */
public final class BookCard {

  private static final String PUBLISHER = "الناشر";

  private BookCard() {}

  public static Optional<String> publisher(String card) {
    return field(card, PUBLISHER);
  }

  static Optional<String> field(String card, String label) {
    if (card == null) return Optional.empty();
    for (String line : ShamelaText.normalizeLineBreaks(card).split("\n")) {
      String trimmed = line.strip();
      if (trimmed.startsWith(label + ":")) {
        String value = trimmed.substring(label.length() + 1).strip();
        return value.isEmpty() ? Optional.empty() : Optional.of(value);
      }
    }
    return Optional.empty();
  }
}
