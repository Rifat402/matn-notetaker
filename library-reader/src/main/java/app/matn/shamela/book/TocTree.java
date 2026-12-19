package app.matn.shamela.book;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Builds a book's table of contents from Shamela's flat list of headings. */
public final class TocTree {

  private static final int ROOT = 0;

  private TocTree() {}

  /** One heading as the book database lists it: parent 0 means top level. */
  public record Heading(int id, int pageIndex, int parentId) {}

  /**
   * Nests headings under their parents, in book order. Headings without a
   * title are skipped, and one whose parent is missing goes to the top level.
   */
  public static List<TocNode> build(List<Heading> headings, Map<Integer, String> titles) {
    Map<Integer, Heading> byId = new HashMap<>();
    headings.forEach(heading -> byId.put(heading.id(), heading));
    Map<Integer, List<Heading>> childrenByParent = new HashMap<>();
    for (Heading heading : headings) {
      if (!titles.containsKey(heading.id())) continue;
      int parent = byId.containsKey(heading.parentId()) ? heading.parentId() : ROOT;
      childrenByParent.computeIfAbsent(parent, key -> new ArrayList<>()).add(heading);
    }
    return nodesUnder(ROOT, childrenByParent, titles);
  }

  private static List<TocNode> nodesUnder(int parentId, Map<Integer, List<Heading>> childrenByParent, Map<Integer, String> titles) {
    List<TocNode> nodes = new ArrayList<>();
    for (Heading heading : childrenByParent.getOrDefault(parentId, List.of())) {
      nodes.add(new TocNode(titles.get(heading.id()), heading.pageIndex(), nodesUnder(heading.id(), childrenByParent, titles)));
    }
    return nodes;
  }
}
