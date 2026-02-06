declare module "pdf-parse" {
  interface PDFParseOptions {
    pagerender?: (pageData: {
      getTextContent: () => Promise<{
        items: ReadonlyArray<{ str: string } | { type: string }>;
      }>;
    }) => Promise<string>;
    max?: number;
  }

  interface PDFParseResult {
    numpages: number;
    numrender: number;
    info: Record<string, string>;
    metadata: Record<string, unknown> | null;
    text: string;
    version: string;
  }

  function pdfParse(
    dataBuffer: Buffer,
    options?: PDFParseOptions
  ): Promise<PDFParseResult>;

  export default pdfParse;
}
