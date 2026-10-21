export type EditorTool = "select" | "create" | "remove-segment";

export type GridSelection = {
  gridId: string;
  rowSpan: number;
  columnSpan: number;
};
