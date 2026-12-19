package app.matn.shamela.book;

import java.util.List;

/** A heading in a book's table of contents, with the page it starts on. */
public record TocNode(String title, int pageIndex, List<TocNode> children) {}
