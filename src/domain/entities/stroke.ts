export interface KanjiVGStroke {
  id: string;
  d: string;
  type: string;
}

export interface KanjiVGStrokeNumber {
  x: number;
  y: number;
  n: number;
}

export interface KanjiStrokeGroup {
  element: string;
  position?: string;
  strokeIndices: number[];
}

export interface KanjiStrokeData {
  code: string;
  paths: KanjiVGStroke[];
  nums: KanjiVGStrokeNumber[];
  groups?: KanjiStrokeGroup[];
}

export interface StrokeCacheRecord extends KanjiStrokeData {
  character: string;
  cachedAt: string;
}
