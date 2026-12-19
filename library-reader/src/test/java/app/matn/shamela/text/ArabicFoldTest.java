package app.matn.shamela.text;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class ArabicFoldTest {

  @Test
  void removesVowelMarksAndTatweel() {
    assertEquals("الكلام", ArabicFold.fold("الكَلَامُ"));
    assertEquals("الحمد", ArabicFold.fold("الحمـــد"));
  }

  @Test
  void foldsTheLettersStudentsTypeDifferently() {
    assertEquals("الاجروميه", ArabicFold.fold("الآجرومية"));
    assertEquals("علي اسلام", ArabicFold.fold("على إسلام"));
  }

  @Test
  void lowercasesAndCollapsesSpaces() {
    assertEquals("ibn malik", ArabicFold.fold("  Ibn   Malik "));
  }
}
