package app.matn.shamela.text;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import app.matn.shamela.text.ShamelaText.PageText;
import app.matn.shamela.text.ShamelaText.RawPage;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ShamelaTextTest {

  @Test
  void keepsTheTextOfNarratorLinksAndHadithTags() {
    String body = "٤/ ١ - <a href=\"inr://man-11166\">يَحْيَى </a>،  عَنْ <a href=\"inr://man-5361\">مَالِكٍ </a>، <hadeeth-323>أَنَّ عُمَرَ<hadeeth>";
    assertEquals("٤/ ١ - يَحْيَى، عَنْ مَالِكٍ، أَنَّ عُمَرَ", ShamelaText.clean(body));
  }

  @Test
  void dropsTheFootnoteMarkButKeepsTheNumberAndPageMarkers() {
    assertEquals("عُمَرَ (١) أَخَّرَ ⦗٦⦘ الصَّلَاةَ", ShamelaText.clean("عُمَرَ (¬١) أَخَّرَ ⦗٦⦘ الصَّلَاةَ"));
  }

  @Test
  void turnsCarriageReturnsIntoLinesAndHeadingSpansIntoTheirText() {
    String body = "<span data-type=\"title\" id=toc-2>باب الكلام</span>\rالكلام هو اللفظ\r\r\r\rوأقسامه ثلاثة";
    assertEquals("باب الكلام\nالكلام هو اللفظ\n\nوأقسامه ثلاثة", ShamelaText.clean(body));
  }

  @Test
  void flattensTablesIntoOneLinePerRow() {
    String table = "<table dir=rtl> <tr> <th>اسم النسخة </th> <th>الرمز </th> </tr> <tr> <td>نسخة مراد ملا </td> <td>الأصل </td> </tr> </table>";
    assertEquals("اسم النسخة الرمز\nنسخة مراد ملا الأصل", ShamelaText.clean(table));
  }

  @Test
  void decodesEntitiesAfterRemovingTags() {
    assertEquals("a < b & c", ShamelaText.clean("a &lt; b <b>&amp;</b> c"));
  }

  @Test
  void labelsEachEditorialLayerOfTheFootnotes() {
    String foot = "(¬١) بهامش الأصل.\r\r<s1>\r «بهذا أمرت»: أي هذا.\r\r<s2>\r أخرجه البخاري.";
    Map<String, String> labels = Map.of("1", "[مَعَانِي الْكَلِمَات]", "2", "[التَّخْرِيجُ]");
    assertEquals(
        "(١) بهامش الأصل.\n\n[مَعَانِي الْكَلِمَات]\n«بهذا أمرت»: أي هذا.\n\n[التَّخْرِيجُ]\nأخرجه البخاري.",
        ShamelaText.footnotes(foot, labels));
  }

  @Test
  void dropsALayerTagThatHasNoLabel() {
    assertEquals("أولا\n\nثانيا", ShamelaText.footnotes("أولا\r\r<s9>\rثانيا", Map.of()));
  }

  @Test
  void treatsBlankFootnotesAsNone() {
    assertNull(ShamelaText.footnotes(" \r ", Map.of()));
    assertNull(ShamelaText.footnotes(null, Map.of()));
  }

  @Test
  void splitsAPageStoredOnlyInTheFootnoteFieldAtTheRule() {
    PageText text = ShamelaText.page(new RawPage(null, "الكتاب: الموطأ\rالمؤلف: مالك\r_________\rنظام الترقيم"), Map.of());
    assertEquals("الكتاب: الموطأ\nالمؤلف: مالك", text.body());
    assertEquals("نظام الترقيم", text.footnotes());
  }

  @Test
  void readsAFootnoteOnlyPageWithoutARuleAsBody() {
    PageText text = ShamelaText.page(new RawPage(null, "مقدمة"), Map.of());
    assertEquals("مقدمة", text.body());
    assertNull(text.footnotes());
  }
}
