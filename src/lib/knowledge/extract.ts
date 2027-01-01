/** Text extraction from file content by MIME type. */
export function extractText(content: string | Buffer, mimeType: string): string | null {
  if (mimeType.startsWith("text/")) {
    return typeof content === "string" ? content : content.toString("utf8");
  }
  if (mimeType === "application/json") {
    try {
      return JSON.stringify(JSON.parse(typeof content === "string" ? content : content.toString("utf8")), null, 2);
    } catch {
      return null;
    }
  }
  // Binary formats (PDF, DOCX, etc.) require an extraction library.
  // Return null so the caller can store fileUrl without extractedText
  // and retry extraction when a library is available.
  return null;
}

/** Return true if we can extract text from this MIME type without external libs. */
export function canExtractInline(mimeType: string): boolean {
  return mimeType.startsWith("text/") || mimeType === "application/json";
}
