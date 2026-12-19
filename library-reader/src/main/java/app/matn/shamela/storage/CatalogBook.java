package app.matn.shamela.storage;

import java.util.Map;

/**
 * A book in the Shamela catalog. `layerLabels` names the editorial layers of
 * its footnotes (s1, s2…), and `downloaded` says whether its text is on disk.
 */
public record CatalogBook(
    int id,
    String title,
    Integer authorId,
    String authorName,
    Map<String, String> layerLabels,
    boolean downloaded,
    boolean hidden) {}
