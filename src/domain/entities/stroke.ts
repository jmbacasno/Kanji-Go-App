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

export interface KanjiStrokeData {
  code: string;
  paths: KanjiVGStroke[];
  nums: KanjiVGStrokeNumber[];
}

export interface StrokeCacheRecord extends KanjiStrokeData {
  character: string;
  cachedAt: string;
}
