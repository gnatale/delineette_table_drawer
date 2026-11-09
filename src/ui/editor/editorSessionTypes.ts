export type EditorTool = "select" | "create";

export type GridSelection = {
  gridId: string;
  rowStart: number;
  rowEnd: number;
  columnStart: number;
  columnEnd: number;
};
