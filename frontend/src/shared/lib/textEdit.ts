/** A change to a text box's value, and where its selection goes afterwards. */
export interface TextEdit {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}
