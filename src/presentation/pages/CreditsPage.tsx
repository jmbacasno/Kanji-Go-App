import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Button, Card, CardContent } from '@/presentation/components/ui/primitives';

type AttributionCategory = 'all' | 'data-fonts' | 'libraries';

interface AttributionEntry {
  name: string;
  authorOrMaintainer: string;
  category: Exclude<AttributionCategory, 'all'>;
  role: string;
  license: string;
  description: string;
  url?: string;
  licenseUrl?: string;
}

const DATA_AND_FONT_CREDITS: readonly AttributionEntry[] = [
  {
    name: 'KanjiVG',
    authorOrMaintainer: 'Ulrich Apel & contributors',
    category: 'data-fonts',
    role: 'Stroke Order SVG Diagrams',
    license: 'CC BY-SA 3.0',
    description:
      'Provides vector stroke paths, stroke direction geometry, and stroke-order numbering for animated playback, guided tracing, and stroke recall.',
    url: 'https://kanjivg.tagaini.net/',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
  {
    name: 'jsDelivr',
    authorOrMaintainer: 'ProspectOne',
    category: 'data-fonts',
    role: 'On-Demand SVG Delivery',
    license: 'Open-Source CDN',
    description:
      'Serves KanjiVG character SVG files dynamically over HTTPS before caching them locally in IndexedDB for offline reuse.',
    url: 'https://www.jsdelivr.com/',
  },
  {
    name: 'OpenJLPT (Kanji & Vocabulary Dataset)',
    authorOrMaintainer: 'evanclan / OpenJLPT & contributors',
    category: 'data-fonts',
    role: '2,383 Kanji & 7,811 Vocabulary Words',
    license: 'CC BY-SA 4.0',
    description:
      'Derived from OpenJLPT (incorporating Jonathan Waller’s JLPT Resources and EDRDG JMdict/KANJIDIC2), mapping kanji and vocabulary to JLPT levels, school grades, frequency ranks, radicals, readings, nanori, and meanings.',
    url: 'https://github.com/evanclan/OpenJLPT',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  {
    name: 'KRADFILE (jmdict-simplified)',
    authorOrMaintainer: 'EDRDG / Jim Breen & scriptin',
    category: 'data-fonts',
    role: 'Kanji Component Decomposition',
    license: 'CC BY-SA 3.0',
    description:
      'Maps kanji characters to their constituent visual components (v3.6.2 JSON distribution) to power multi-component search and narrowing in the Library.',
    url: 'https://www.edrdg.org/krad/kradinf.html',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
  {
    name: 'Shippori Mincho',
    authorOrMaintainer: 'Fontdasu (Google Fonts)',
    category: 'data-fonts',
    role: 'Display & Kanji Serif Typeface',
    license: 'SIL OFL 1.1',
    description:
      'High-contrast Mincho serif used for page headings and large kanji study glyphs.',
    url: 'https://fonts.google.com/specimen/Shippori+Mincho',
    licenseUrl: 'https://openfontlicense.org/',
  },
  {
    name: 'Zen Kaku Gothic New',
    authorOrMaintainer: 'Yoshimichi Ohira (Google Fonts)',
    category: 'data-fonts',
    role: 'Primary UI Typeface',
    license: 'SIL OFL 1.1',
    description:
      'Balanced Japanese and Latin sans-serif font used across body copy, readings, and navigation.',
    url: 'https://fonts.google.com/specimen/Zen+Kaku+Gothic+New',
    licenseUrl: 'https://openfontlicense.org/',
  },
  {
    name: 'IBM Plex Mono',
    authorOrMaintainer: 'IBM (Google Fonts)',
    category: 'data-fonts',
    role: 'Tabular & Technical Monospace',
    license: 'SIL OFL 1.1',
    description:
      'Monospace typeface used for tabular review intervals, daily targets, streaks, and Unicode identifiers.',
    url: 'https://fonts.google.com/specimen/IBM+Plex+Mono',
    licenseUrl: 'https://openfontlicense.org/',
  },
];

const LIBRARY_CREDITS: readonly AttributionEntry[] = [
  {
    name: 'ts-fsrs',
    authorOrMaintainer: 'open-spaced-repetition',
    category: 'libraries',
    role: 'Spaced-Repetition Scheduler',
    license: 'MIT',
    description:
      'Implements the Free Spaced Repetition Scheduler (FSRS) algorithm driving due-date calculations, card stability, and rating interval previews.',
    url: 'https://github.com/open-spaced-repetition/ts-fsrs',
  },
  {
    name: 'WanaKana',
    authorOrMaintainer: 'WaniKani / Tofugu & contributors',
    category: 'libraries',
    role: 'Kana & Romaji Transliteration',
    license: 'MIT',
    description:
      'Converts katakana, hiragana, and Hepburn romaji for accurate cross-level reading search in the kanji library.',
    url: 'https://wanakana.com/',
  },
  {
    name: 'React & React DOM',
    authorOrMaintainer: 'Meta Platforms, Inc.',
    category: 'libraries',
    role: 'UI Component Runtime',
    license: 'MIT',
    description:
      'Powers declarative state rendering and interactive interfaces across all study, review, and practice views.',
    url: 'https://react.dev/',
  },
  {
    name: 'React Router',
    authorOrMaintainer: 'Shopify & Remix Contributors',
    category: 'libraries',
    role: 'Client-Side Routing',
    license: 'MIT',
    description:
      'Manages navigation between onboarding, dashboard, library, kanji detail, review, quiz, scanner, and settings routes.',
    url: 'https://reactrouter.com/',
  },
  {
    name: 'TanStack Query',
    authorOrMaintainer: 'Tanner Linsley & contributors',
    category: 'libraries',
    role: 'In-Session Stroke Caching',
    license: 'MIT',
    description:
      'Caches parsed KanjiVG stroke data in memory so repeated kanji previews and practice sessions load instantaneously.',
    url: 'https://tanstack.com/query',
  },
  {
    name: 'Dexie.js',
    authorOrMaintainer: 'David Fahlander & contributors',
    category: 'libraries',
    role: 'IndexedDB Persistence',
    license: 'Apache-2.0',
    description:
      'Stores kanji progress records, daily activity logs, and offline KanjiVG stroke caches locally inside browser IndexedDB.',
    url: 'https://dexie.org/',
  },
  {
    name: 'Tailwind CSS',
    authorOrMaintainer: 'Tailwind Labs',
    category: 'libraries',
    role: 'Design System & Styling',
    license: 'MIT',
    description:
      'Utility-first CSS framework powering responsive layouts and Washi Light / Sumi Dark visual themes.',
    url: 'https://tailwindcss.com/',
  },
  {
    name: 'Motion',
    authorOrMaintainer: 'Matt Perry & Framer contributors',
    category: 'libraries',
    role: 'Card & Stroke Transitions',
    license: 'MIT',
    description:
      'Drives flashcard reveal transitions, quiz card animations, and stroke-recall feedback animations.',
    url: 'https://motion.dev/',
  },
  {
    name: 'Lucide React',
    authorOrMaintainer: 'Lucide Contributors',
    category: 'libraries',
    role: 'Interface Iconography',
    license: 'ISC',
    description:
      'Provides consistent outline icons for navigation, review controls, filters, and backup actions.',
    url: 'https://lucide.dev/',
  },
  {
    name: 'Web Audio API & Web Storage',
    authorOrMaintainer: 'W3C Browser Standards',
    category: 'libraries',
    role: 'Synthesized Sound & Preferences',
    license: 'Browser Native',
    description:
      'Synthesizes quiz audio chimes locally via AudioContext with zero external audio downloads and saves preferences in IndexedDB.',
  },
];

const FILTER_OPTIONS: ReadonlyArray<{
  id: AttributionCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Attributions' },
  { id: 'data-fonts', label: 'Data & Fonts' },
  { id: 'libraries', label: 'Libraries & APIs' },
];

function AttributionCard({ entry }: { entry: AttributionEntry }) {
  return (
    <Card className="py-5">
      <CardContent className="flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold text-card-foreground">
                {entry.name}
              </h3>
              <p className="text-xs text-muted-foreground">
                <span>{entry.role}</span>
                <span aria-hidden="true"> · </span>
                <span>{entry.authorOrMaintainer}</span>
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap shrink-0">
              {entry.license}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-card-foreground/85">
            {entry.description}
          </p>
        </div>

        {(entry.url || entry.licenseUrl) && (
          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-4 text-xs font-medium">
            {entry.url && (
              <a
                href={entry.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 min-h-[40px] text-[#C83E3B] dark:text-[#F06B68] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E3B] whitespace-nowrap shrink-0"
              >
                <span>Project page</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}
            {entry.licenseUrl && (
              <a
                href={entry.licenseUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 min-h-[40px] text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E3B] whitespace-nowrap shrink-0"
              >
                <span>License text</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function CreditsPage() {
  const [category, setCategory] = useState<AttributionCategory>('all');

  const showDataAndFonts = category === 'all' || category === 'data-fonts';
  const showLibraries = category === 'all' || category === 'libraries';

  return (
    <div className="w-full space-y-8">
      <header className="border-b border-border pb-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/settings"
            className="inline-flex items-center gap-2 min-h-[44px] text-xs font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Back to Settings</span>
          </Link>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-balance">
            Credits &amp; Attributions
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Kanji Go runs locally in your browser using open kanji stroke data,
            open-source typefaces, and client-side spaced-repetition libraries.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter attributions by category"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-muted border border-border"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = category === option.id;
            return (
              <Button
                key={option.id}
                variant={active ? 'secondary' : 'ghost'}
                size="sm"
                onPress={() => setCategory(option.id)}
                aria-pressed={active}
                className={`min-h-[40px] px-3.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-card text-foreground shadow-xs hover:bg-card'
                    : 'text-muted-foreground hover:text-foreground hover:bg-transparent'
                }`}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </header>

      <Card aria-label="KanjiVG license notice" className="py-6">
        <CardContent className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-card-foreground">
              KanjiVG Stroke Order Attribution
            </h2>
            <span className="font-mono text-xs text-muted-foreground">
              CC BY-SA 3.0 · Copyright Ulrich Apel
            </span>
          </div>
          <p className="text-sm leading-relaxed text-card-foreground/85">
            All stroke-order animations, guided drag paths, and stroke-recall targets
            are derived from KanjiVG data created by Ulrich Apel and contributors,
            used under the Creative Commons Attribution-ShareAlike 3.0 Unported
            license.
          </p>
        </CardContent>
      </Card>

      {showDataAndFonts && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-bold">
              01. Kanji Data &amp; Typography
            </h2>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {DATA_AND_FONT_CREDITS.length} items
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DATA_AND_FONT_CREDITS.map((entry) => (
              <AttributionCard key={entry.name} entry={entry} />
            ))}
          </div>
        </section>
      )}

      {showLibraries && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-bold">
              02. Open-Source Libraries &amp; Browser APIs
            </h2>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {LIBRARY_CREDITS.length} items
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {LIBRARY_CREDITS.map((entry) => (
              <AttributionCard key={entry.name} entry={entry} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
