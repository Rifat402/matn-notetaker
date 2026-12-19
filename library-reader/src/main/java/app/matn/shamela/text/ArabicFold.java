package app.matn.shamela.text;

import java.util.regex.Pattern;

/**
 * Folds Arabic for matching titles and names: no vowel marks or tatweel,
 * hamza-carrying alefs and alef wasla read as alef, alef maqsura as ya, and
 * ta marbuta as ha. Matches how students type a title from memory.
 */
public final class ArabicFold {

  private static final Pattern TASHKEEL = Pattern.compile("[\\u064B-\\u065F\\u0670\\u0640]");
  private static final Pattern SPACES = Pattern.compile("\\s+");

  private ArabicFold() {}

  public static String fold(String text) {
    String bare = TASHKEEL.matcher(text).replaceAll("");
    StringBuilder folded = new StringBuilder(bare.length());
    bare.codePoints().map(ArabicFold::foldLetter).forEach(folded::appendCodePoint);
    return SPACES.matcher(folded.toString().toLowerCase()).replaceAll(" ").strip();
  }

  private static int foldLetter(int letter) {
    return switch (letter) {
      case 'أ', 'إ', 'آ', 'ٱ' -> 'ا';
      case 'ى' -> 'ي';
      case 'ة' -> 'ه';
      default -> letter;
    };
  }
}
