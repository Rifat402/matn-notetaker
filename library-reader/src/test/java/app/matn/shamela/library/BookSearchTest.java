package app.matn.shamela.library;

import static org.junit.jupiter.api.Assertions.assertEquals;

import app.matn.shamela.storage.CatalogBook;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class BookSearchTest {

  private static CatalogBook book(int id, String title, String author, boolean downloaded) {
    return new CatalogBook(id, title, null, author, Map.of(), downloaded, false);
  }

  private static final List<CatalogBook> CATALOG = List.of(
      book(1, "شرح الآجرومية", "ابن عثيمين", true),
      book(2, "الآجرومية", "ابن آجروم", true),
      book(3, "الموطأ", "مالك بن أنس", true),
      book(4, "الآجرومية - ط أخرى", "ابن آجروم", false),
      new CatalogBook(5, "الآجرومية المخفية", null, null, Map.of(), true, true),
      book(6, "التوحيد لابن عبد الوهاب", "محمد بن عبد الوهاب", true),
      book(7, "حاشية كتاب التوحيد", "عبد الرحمن بن قاسم", true),
      book(8, "كتاب التوحيد وإثبات صفات الرب", "ابن خزيمة", true),
      book(9, "كتاب الأم", "الشافعي", true));

  private static List<Integer> ids(List<CatalogBook> books) {
    return books.stream().map(CatalogBook::id).toList();
  }

  @Test
  void findsDownloadedBooksByTitleIgnoringHamzaAndVowels() {
    assertEquals(List.of(2, 1), ids(BookSearch.search(CATALOG, "الاجروميه", 10)));
  }

  @Test
  void matchesEveryWordAcrossTitleAndAuthor() {
    assertEquals(List.of(3), ids(BookSearch.search(CATALOG, "موطا مالك", 10)));
  }

  @Test
  void findsATitleCataloguedWithoutTheWordKitab() {
    assertEquals(List.of(6), ids(BookSearch.search(CATALOG, "كتاب التوحيد عبد الوهاب", 10)));
  }

  @Test
  void ranksTitlesStartingWithTheQueryFirstAndTheMatnBeforeItsCommentary() {
    assertEquals(List.of(6, 8, 7), ids(BookSearch.search(CATALOG, "كتاب التوحيد", 10)));
  }

  @Test
  void keepsCommentaryWordsMeaningful() {
    assertEquals(List.of(7), ids(BookSearch.search(CATALOG, "حاشية التوحيد", 10)));
  }

  @Test
  void usesOptionalWordsWhenTheyAreAllThatWasTyped() {
    assertEquals(List.of(9, 8, 7), ids(BookSearch.search(CATALOG, "كتاب", 10)));
  }

  @Test
  void listsEveryDownloadedBookForAnEmptyQueryUpToTheLimit() {
    assertEquals(7, BookSearch.search(CATALOG, "", 10).size());
    assertEquals(1, BookSearch.search(CATALOG, " ", 1).size());
  }

  @Test
  void dropsOnlyTheOptionalWords() {
    assertEquals(List.of("التوحيد"), BookSearch.requiredWords("متن التوحيد"));
    assertEquals(List.of("كتاب"), BookSearch.requiredWords("كتاب"));
  }
}
