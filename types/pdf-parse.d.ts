declare module 'pdf-parse/lib/pdf-parse.js' {
  function PDFParse(
    dataBuffer: Buffer | Uint8Array,
    options?: any
  ): Promise<{
    numpages: number;
    numrender: number;
    info: any;
    metadata: any;
    version: string;
    text: string;
  }>;
  export default PDFParse;
}
