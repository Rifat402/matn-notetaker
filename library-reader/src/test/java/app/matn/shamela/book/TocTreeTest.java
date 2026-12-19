package app.matn.shamela.book;

import static org.junit.jupiter.api.Assertions.assertEquals;

import app.matn.shamela.book.TocTree.Heading;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class TocTreeTest {

  @Test
  void nestsHeadingsUnderTheirParentsInBookOrder() {
    List<Heading> headings = List.of(new Heading(1, 1, 0), new Heading(2, 2, 1), new Heading(3, 4, 1), new Heading(4, 9, 0));
    Map<Integer, String> titles = Map.of(1, "كتاب الصلاة", 2, "باب الوقت", 3, "باب الأذان", 4, "كتاب الزكاة");

    assertEquals(
        List.of(
            new TocNode("كتاب الصلاة", 1, List.of(new TocNode("باب الوقت", 2, List.of()), new TocNode("باب الأذان", 4, List.of()))),
            new TocNode("كتاب الزكاة", 9, List.of())),
        TocTree.build(headings, titles));
  }

  @Test
  void skipsUntitledHeadingsAndLiftsOrphansToTheTop() {
    List<Heading> headings = List.of(new Heading(1, 1, 0), new Heading(2, 3, 77));
    assertEquals(List.of(new TocNode("يتيم", 3, List.of())), TocTree.build(headings, Map.of(2, "يتيم")));
  }
}
