export type UploadItem = {
  name: string;
  pct: number;
  status: "subiendo" | "indexando" | "listo" | "error";
  errorCode?: string;
};
