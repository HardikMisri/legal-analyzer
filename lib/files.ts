export const BUCKET = "documents";
export const MAX_BYTES = 50 * 1024 * 1024;

export const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export const extension = (name: string) => name.split(".").pop()!.toLowerCase();
