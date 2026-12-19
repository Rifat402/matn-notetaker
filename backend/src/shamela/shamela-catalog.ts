import type { ShamelaLibraryBookDto } from '@matn/contracts';

/**
 * Port to the list of books the server can import without a link. Only a
 * local library has one; shamela.ws offers no catalog the app may query.
 */
export abstract class ShamelaCatalog {
  abstract readonly available: boolean;
  abstract search(query: string): Promise<ShamelaLibraryBookDto[]>;
}
