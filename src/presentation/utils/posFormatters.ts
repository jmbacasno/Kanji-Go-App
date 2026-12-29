export interface PartOfSpeechInfo {
  tag: string;
  category: string;
  label: string;
  description: string;
}

export interface PartOfSpeechGroup {
  category: string;
  details: PartOfSpeechInfo[];
}

const POS_ENTRIES: Record<
  string,
  { category: string; label: string; description: string }
> = {
  'adj-f': {
    category: 'Adjective',
    label: 'Pre-noun',
    description: 'noun or verb acting prenominally',
  },
  'adj-i': {
    category: 'Adjective',
    label: 'i-adj',
    description: 'adjective (keiyoushi)',
  },
  'adj-ix': {
    category: 'Adjective',
    label: 'yoi/ii-adj',
    description: 'adjective (keiyoushi) - yoi/ii class',
  },
  'adj-ku': {
    category: 'Adjective',
    label: 'ku-adj',
    description: "'ku' adjective (archaic)",
  },
  'adj-na': {
    category: 'Adjective',
    label: 'na-adj',
    description: 'adjectival nouns or quasi-adjectives (keiyodoshi)',
  },
  'adj-nari': {
    category: 'Adjective',
    label: 'nari-adj',
    description: 'archaic/formal form of na-adjective',
  },
  'adj-no': {
    category: 'Adjective',
    label: 'no-adj',
    description: "nouns which may take the genitive case particle 'no'",
  },
  'adj-pn': {
    category: 'Adjective',
    label: 'Pre-noun adj',
    description: 'pre-noun adjectival (rentaishi)',
  },
  'adj-t': {
    category: 'Adjective',
    label: 'taru-adj',
    description: "'taru' adjective",
  },
  adv: {
    category: 'Adverb',
    label: 'Adverb',
    description: 'adverb (fukushi)',
  },
  'adv-to': {
    category: 'Adverb',
    label: 'Adverb (to)',
    description: "adverb taking the 'to' particle",
  },
  aux: {
    category: 'Auxiliary',
    label: 'Auxiliary',
    description: 'auxiliary',
  },
  'aux-adj': {
    category: 'Adjective',
    label: 'Aux adj',
    description: 'auxiliary adjective',
  },
  'aux-v': {
    category: 'Verb',
    label: 'Aux verb',
    description: 'auxiliary verb',
  },
  conj: {
    category: 'Conjunction',
    label: 'Conjunction',
    description: 'conjunction',
  },
  ctr: {
    category: 'Counter',
    label: 'Counter',
    description: 'counter',
  },
  exp: {
    category: 'Expression',
    label: 'Expression',
    description: 'expressions (phrases, clauses, etc.)',
  },
  int: {
    category: 'Interjection',
    label: 'Interjection',
    description: 'interjection (kandoushi)',
  },
  n: {
    category: 'Noun',
    label: 'Noun',
    description: 'noun (common) (futsuumeishi)',
  },
  'n-pref': {
    category: 'Prefix',
    label: 'Noun prefix',
    description: 'noun, used as a prefix',
  },
  'n-suf': {
    category: 'Suffix',
    label: 'Noun suffix',
    description: 'noun, used as a suffix',
  },
  num: {
    category: 'Number',
    label: 'Numeric',
    description: 'numeric',
  },
  pn: {
    category: 'Pronoun',
    label: 'Pronoun',
    description: 'pronoun',
  },
  pref: {
    category: 'Prefix',
    label: 'Prefix',
    description: 'prefix',
  },
  prt: {
    category: 'Particle',
    label: 'Particle',
    description: 'particle',
  },
  suf: {
    category: 'Suffix',
    label: 'Suffix',
    description: 'suffix',
  },
  unc: {
    category: 'Unclassified',
    label: 'Unclassified',
    description: 'unclassified',
  },
  v1: {
    category: 'Verb',
    label: 'Ichidan verb',
    description: 'Ichidan verb',
  },
  'v1-s': {
    category: 'Verb',
    label: 'Ichidan verb (kureru)',
    description: 'Ichidan verb - kureru special class',
  },
  v5aru: {
    category: 'Verb',
    label: 'Godan verb (-aru)',
    description: 'Godan verb - -aru special class',
  },
  v5b: {
    category: 'Verb',
    label: 'Godan verb (-bu)',
    description: "Godan verb with 'bu' ending",
  },
  v5g: {
    category: 'Verb',
    label: 'Godan verb (-gu)',
    description: "Godan verb with 'gu' ending",
  },
  v5k: {
    category: 'Verb',
    label: 'Godan verb (-ku)',
    description: "Godan verb with 'ku' ending",
  },
  'v5k-s': {
    category: 'Verb',
    label: 'Godan verb (iku/yuku)',
    description: 'Godan verb - Iku/Yuku special class',
  },
  v5m: {
    category: 'Verb',
    label: 'Godan verb (-mu)',
    description: "Godan verb with 'mu' ending",
  },
  v5n: {
    category: 'Verb',
    label: 'Godan verb (-nu)',
    description: "Godan verb with 'nu' ending",
  },
  v5r: {
    category: 'Verb',
    label: 'Godan verb (-ru)',
    description: "Godan verb with 'ru' ending",
  },
  'v5r-i': {
    category: 'Verb',
    label: 'Godan verb (-ru, irreg.)',
    description: "Godan verb with 'ru' ending (irregular verb)",
  },
  v5s: {
    category: 'Verb',
    label: 'Godan verb (-su)',
    description: "Godan verb with 'su' ending",
  },
  v5t: {
    category: 'Verb',
    label: 'Godan verb (-tsu)',
    description: "Godan verb with 'tsu' ending",
  },
  v5u: {
    category: 'Verb',
    label: 'Godan verb (-u)',
    description: "Godan verb with 'u' ending",
  },
  'v5u-s': {
    category: 'Verb',
    label: 'Godan verb (-u, special)',
    description: "Godan verb with 'u' ending (special class)",
  },
  vi: {
    category: 'Verb',
    label: 'Intransitive',
    description: 'intransitive verb',
  },
  vk: {
    category: 'Verb',
    label: 'Kuru verb',
    description: 'Kuru verb - special class',
  },
  vs: {
    category: 'Verb',
    label: 'Suru verb',
    description: 'noun or participle which takes the aux. verb suru',
  },
  'vs-i': {
    category: 'Verb',
    label: 'Suru verb',
    description: 'suru verb - included',
  },
  'vs-s': {
    category: 'Verb',
    label: 'Suru verb (special)',
    description: 'suru verb - special class',
  },
  vt: {
    category: 'Verb',
    label: 'Transitive',
    description: 'transitive verb',
  },
  vz: {
    category: 'Verb',
    label: 'Zuru verb',
    description: 'Ichidan verb - zuru verb (alternative form of -jiru verbs)',
  },
};

export function getPartOfSpeechInfo(tag: string): PartOfSpeechInfo {
  const entry = POS_ENTRIES[tag];
  if (entry) {
    return { tag, ...entry };
  }
  return { tag, category: tag, label: tag, description: tag };
}

export function getPartOfSpeechGroups(tags: string[]): PartOfSpeechGroup[] {
  const groups = new Map<string, PartOfSpeechInfo[]>();
  const seenTags = new Set<string>();

  for (const tag of tags) {
    if (seenTags.has(tag)) continue;
    seenTags.add(tag);

    const info = getPartOfSpeechInfo(tag);
    const list = groups.get(info.category);
    if (list) {
      list.push(info);
    } else {
      groups.set(info.category, [info]);
    }
  }

  return Array.from(groups, ([category, details]) => ({ category, details }));
}
