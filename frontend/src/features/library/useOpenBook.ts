import { useNavigate } from 'react-router';

/** After an import: close the dialog and open the book at its first page. */
export function useOpenBook(onDone: () => void) {
  const navigate = useNavigate();
  return (book: { id: string }) => {
    onDone();
    navigate(`/books/${book.id}/pages/1`);
  };
}
