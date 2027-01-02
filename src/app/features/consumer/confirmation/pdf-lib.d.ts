// The prebundled ESM entry has the same exports as pdf-lib's default entry.
declare module 'pdf-lib/dist/pdf-lib.esm.js' {
  export { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
}
