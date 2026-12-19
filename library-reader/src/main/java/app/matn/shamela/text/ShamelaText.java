package app.matn.shamela.text;

import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns the marked-up text Shamela stores into the plain text the notebook
 * reads: one paragraph per line, Shamela's links and tags removed, the
 * printed-page markers ⦗٦⦘ and footnote numbers (١) kept.
 */
public final class ShamelaText {

  private static final Pattern LINE_BREAKS = Pattern.compile("\r\n?");
  private static final Pattern BREAK_TAGS = Pattern.compile("(?i)<br\\s*/?>|</tr>");
  private static final Pattern CELL_ENDS = Pattern.compile("(?i)</t[dh]>");
  private static final Pattern TAGS = Pattern.compile("<[^>]*>");
  private static final Pattern LAYER_TAG = Pattern.compile("\n*<s(\\d+)>\n*");
  private static final Pattern FOOTNOTE_RULE = Pattern.compile("\n_{5,}\n?");
  private static final Pattern SPACES = Pattern.compile("[ \\t\\u00A0]+");
  private static final Pattern SPACE_BEFORE_PUNCTUATION = Pattern.compile(" +([،؛.:؟!)\\]»,;])");
  private static final Pattern BLANK_LINES = Pattern.compile("\n{3,}");
  /** Shamela's marker on footnote numbers: (¬١). */
  private static final String FOOTNOTE_MARK = "¬";

  private ShamelaText() {}

  /** The main text and footnotes of one page as Shamela stores them; either may be missing. */
  public record RawPage(String body, String foot) {}

  /** The text of one page, ready to read. */
  public record PageText(String body, String footnotes) {}

  /**
   * Cleans one page. A page stored without a separate body keeps its text in
   * the footnote field, with the footnotes after a line of underscores.
   */
  public static PageText page(RawPage raw, Map<String, String> layerLabels) {
    if (raw.body() != null) {
      return new PageText(clean(raw.body()), footnotes(raw.foot(), layerLabels));
    }
    String combined = normalizeLineBreaks(raw.foot() == null ? "" : raw.foot());
    Matcher rule = FOOTNOTE_RULE.matcher(combined);
    if (!rule.find()) return new PageText(clean(combined), null);
    return new PageText(
        clean(combined.substring(0, rule.start())), footnotes(combined.substring(rule.end()), layerLabels));
  }

  /** Plain text from Shamela markup. */
  public static String clean(String markup) {
    String text = normalizeLineBreaks(markup);
    text = BREAK_TAGS.matcher(text).replaceAll("\n");
    text = CELL_ENDS.matcher(text).replaceAll(" ");
    text = TAGS.matcher(text).replaceAll("");
    text = decodeEntities(text).replace(FOOTNOTE_MARK, "");
    return tidyWhitespace(text);
  }

  /**
   * Footnotes, with each editorial layer (<s1>, <s2>…) introduced by the label
   * the book defines for it, such as [التخريج]. Null when there are none.
   */
  public static String footnotes(String markup, Map<String, String> layerLabels) {
    if (markup == null) return null;
    String labelled = LAYER_TAG.matcher(normalizeLineBreaks(markup)).replaceAll(match -> {
      String label = layerLabels.get(match.group(1));
      return Matcher.quoteReplacement(label == null ? "\n\n" : "\n\n" + label + "\n");
    });
    String text = clean(labelled);
    return text.isEmpty() ? null : text;
  }

  public static String normalizeLineBreaks(String text) {
    return LINE_BREAKS.matcher(text).replaceAll("\n");
  }

  private static String decodeEntities(String text) {
    return text
        .replace("&nbsp;", " ")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&amp;", "&");
  }

  private static String tidyWhitespace(String text) {
    String spaced = SPACES.matcher(text).replaceAll(" ");
    spaced = SPACE_BEFORE_PUNCTUATION.matcher(spaced).replaceAll("$1");
    StringBuilder lines = new StringBuilder(spaced.length());
    for (String line : spaced.split("\n", -1)) {
      lines.append(line.strip()).append('\n');
    }
    return BLANK_LINES.matcher(lines).replaceAll("\n\n").strip();
  }
}
