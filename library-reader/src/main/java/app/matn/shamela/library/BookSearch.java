package app.matn.shamela.library;

import app.matn.shamela.storage.CatalogBook;
import app.matn.shamela.text.ArabicFold;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Finds downloaded books by title or author. Every meaningful word of the
 * query must appear in the title or author; words that Shamela titles often
 * leave out ("كتاب التوحيد" is catalogued as "التوحيد لابن عبد الوهاب") are
 * optional. Titles that start with the query (with or without those words)
 * come first, then titles containing it, then the rest; shorter titles first
 * within each group, as a matn's title is usually shorter than its commentaries'.
 */
public final class BookSearch {

  /**
   * Words people put before a title that the catalog often omits, folded.
   * "شرح" and "حاشية" are not here: they tell a commentary from its matn.
   */
  private static final Set<String> OPTIONAL_WORDS =
      Set.of("كتاب", "الكتاب", "متن", "المتن", "رساله", "الرساله");

  private BookSearch() {}

  public static List<CatalogBook> search(List<CatalogBook> catalog, String query, int limit) {
    String phrase = ArabicFold.fold(query);
    List<String> required = requiredWords(phrase);
    return catalog.stream()
        .filter(book -> book.downloaded() && !book.hidden())
        .filter(book -> required.stream().allMatch(searchableText(book)::contains))
        .sorted(Comparator.comparingInt((CatalogBook book) -> rank(book, phrase, String.join(" ", required)))
            .thenComparingInt(book -> book.title().length())
            .thenComparing(CatalogBook::title))
        .limit(limit)
        .toList();
  }

  /** The words that must match: all but the optional ones, unless nothing else was typed. */
  static List<String> requiredWords(String foldedQuery) {
    List<String> words = Arrays.stream(foldedQuery.split(" ")).filter(word -> !word.isEmpty()).toList();
    List<String> meaningful = words.stream().filter(word -> !OPTIONAL_WORDS.contains(word)).toList();
    return meaningful.isEmpty() ? words : meaningful;
  }

  private static int rank(CatalogBook book, String phrase, String requiredPhrase) {
    String title = ArabicFold.fold(book.title());
    if (title.startsWith(phrase) || title.startsWith(requiredPhrase)) return 0;
    if (title.contains(phrase)) return 1;
    return 2;
  }

  private static String searchableText(CatalogBook book) {
    return ArabicFold.fold(book.title() + " " + Objects.requireNonNullElse(book.authorName(), ""));
  }
}
