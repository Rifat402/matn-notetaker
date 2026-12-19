package app.matn.shamela.text;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;
import org.junit.jupiter.api.Test;

class BookCardTest {

  private static final String CARD = "الكتاب: الآجرومية\rالمؤلف: ابن آجروم\rالناشر: دار الصميعي\rالطبعة: الأولى";

  @Test
  void readsThePublisherLine() {
    assertEquals(Optional.of("دار الصميعي"), BookCard.publisher(CARD));
  }

  @Test
  void isEmptyWithoutAPublisher() {
    assertTrue(BookCard.publisher("الكتاب: متن").isEmpty());
    assertTrue(BookCard.publisher("الناشر: ").isEmpty());
    assertTrue(BookCard.publisher(null).isEmpty());
  }
}
