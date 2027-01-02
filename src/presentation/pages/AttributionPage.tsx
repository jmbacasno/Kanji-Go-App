import { ExternalLink } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Card,
} from '@/presentation/components/ui/primitives';

interface AttributionEntry {
  id: string;
  name: string;
  creator: string;
  description: string;
  projectUrl: string;
  licenseLabel: string;
  licenseUrl: string;
}

interface AttributionGroup {
  title: 'Dataset' | 'Fonts' | 'Libraries';
  entries: readonly AttributionEntry[];
}

const ATTRIBUTION_GROUPS: readonly AttributionGroup[] = [
  {
    title: 'Dataset',
    entries: [
      {
        id: 'jmdict-simplified',
        name: 'JMdict Simplified',
        creator: 'scriptin & EDRDG',
        description:
          'Provides Japanese vocabulary entries, readings, and meanings.',
        projectUrl: 'https://github.com/scriptin/jmdict-simplified',
        licenseLabel: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
      {
        id: 'kanjivg',
        name: 'KanjiVG',
        creator: 'Ulrich Apel & contributors',
        description:
          'Provides stroke-order paths for animations, guided tracing, and recall quizzes.',
        projectUrl: 'https://kanjivg.tagaini.net/',
        licenseLabel: 'CC BY-SA 3.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
      },
      {
        id: 'kradfile',
        name: 'KRADFILE',
        creator: 'EDRDG / Jim Breen & scriptin',
        description:
          'Maps kanji characters to their visual components for filtering in the library.',
        projectUrl: 'https://www.edrdg.org/krad/kradinf.html',
        licenseLabel: 'CC BY-SA 3.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
      },
      {
        id: 'openjlpt',
        name: 'OpenJLPT',
        creator: 'evanclan & contributors',
        description:
          'Provides kanji and vocabulary data with JLPT levels, grades, readings, and meanings.',
        projectUrl: 'https://github.com/evanclan/OpenJLPT',
        licenseLabel: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
      {
        id: 'wikipedia',
        name: 'Wikipedia',
        creator: 'Wikipedia contributors',
        description:
          'Provides reference information for Kangxi kanji radicals and their meanings.',
        projectUrl: 'https://en.wikipedia.org/wiki/Kangxi_radical',
        licenseLabel: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    ],
  },
  {
    title: 'Fonts',
    entries: [
      {
        id: 'klee-one',
        name: 'Klee One',
        creator: 'Fontworks',
        description: 'Handwritten-style typeface used for displaying kanji characters.',
        projectUrl: 'https://fonts.google.com/specimen/Klee+One',
        licenseLabel: 'SIL OFL 1.1',
        licenseUrl: 'https://openfontlicense.org/',
      },
      {
        id: 'lxgw-wenkai-tc',
        name: 'LXGW WenKai TC',
        creator: 'LXGW',
        description: 'Fallback handwritten-style typeface for kanji and rare characters.',
        projectUrl: 'https://fonts.google.com/specimen/LXGW+WenKai+TC',
        licenseLabel: 'SIL OFL 1.1',
        licenseUrl: 'https://openfontlicense.org/',
      },
      {
        id: 'noto-sans',
        name: 'Noto Sans',
        creator: 'Google',
        description: 'Sans-serif typeface used for display text, headings, body copy, and UI labels.',
        projectUrl: 'https://fonts.google.com/specimen/Noto+Sans',
        licenseLabel: 'SIL OFL 1.1',
        licenseUrl: 'https://openfontlicense.org/',
      },
      {
        id: 'noto-sans-jp',
        name: 'Noto Sans JP',
        creator: 'Google',
        description: 'Japanese sans-serif typeface paired with Noto Sans for headings, body text, and UI labels.',
        projectUrl: 'https://fonts.google.com/specimen/Noto+Sans+JP',
        licenseLabel: 'SIL OFL 1.1',
        licenseUrl: 'https://openfontlicense.org/',
      },
      {
        id: 'noto-sans-mono',
        name: 'Noto Sans Mono',
        creator: 'Google',
        description: 'Monospace typeface used for numbers, counters, and tabular values.',
        projectUrl: 'https://fonts.google.com/specimen/Noto+Sans+Mono',
        licenseLabel: 'SIL OFL 1.1',
        licenseUrl: 'https://openfontlicense.org/',
      },
    ],
  },
  {
    title: 'Libraries',
    entries: [
      {
        id: 'dexie',
        name: 'Dexie.js',
        creator: 'David Fahlander & contributors',
        description: 'Saves study progress, quiz history, and stroke caches in IndexedDB.',
        projectUrl: 'https://dexie.org/',
        licenseLabel: 'Apache-2.0',
        licenseUrl: 'https://github.com/dexie/Dexie.js/blob/master/LICENSE',
      },
      {
        id: 'jsdelivr',
        name: 'jsDelivr',
        creator: 'ProspectOne',
        description:
          'Serves Google Font files used when generating printable practice sheet PDFs.',
        projectUrl: 'https://www.jsdelivr.com/',
        licenseLabel: 'MIT',
        licenseUrl: 'https://github.com/jsdelivr/jsdelivr/blob/master/LICENSE',
      },
      {
        id: 'lucide-react',
        name: 'Lucide React',
        creator: 'Lucide contributors',
        description: 'Provides the outline icons used throughout the app.',
        projectUrl: 'https://lucide.dev/',
        licenseLabel: 'ISC',
        licenseUrl: 'https://github.com/lucide-icons/lucide/blob/main/LICENSE',
      },
      {
        id: 'motion',
        name: 'Motion',
        creator: 'Matt Perry & contributors',
        description: 'Animates card transitions and interactive UI feedback.',
        projectUrl: 'https://motion.dev/',
        licenseLabel: 'MIT',
        licenseUrl: 'https://github.com/motiondivision/motion/blob/main/LICENSE.md',
      },
      {
        id: 'react',
        name: 'React & React DOM',
        creator: 'Meta Platforms, Inc.',
        description: 'Builds and updates the user interface across the app.',
        projectUrl: 'https://react.dev/',
        licenseLabel: 'MIT',
        licenseUrl: 'https://github.com/facebook/react/blob/main/LICENSE',
      },
      {
        id: 'react-aria',
        name: 'React Aria Components',
        creator: 'Adobe',
        description:
          'Provides accessible UI primitives for buttons, dialogs, sheets, and accordions.',
        projectUrl: 'https://react-spectrum.adobe.com/react-aria/',
        licenseLabel: 'Apache-2.0',
        licenseUrl: 'https://github.com/adobe/react-spectrum/blob/main/LICENSE',
      },
      {
        id: 'react-router',
        name: 'React Router',
        creator: 'Shopify & Remix contributors',
        description: 'Manages navigation between pages in the app.',
        projectUrl: 'https://reactrouter.com/',
        licenseLabel: 'MIT',
        licenseUrl: 'https://github.com/remix-run/react-router/blob/main/LICENSE.md',
      },
      {
        id: 'tailwindcss',
        name: 'Tailwind CSS',
        creator: 'Tailwind Labs',
        description: 'Styles the layout, spacing, and light and dark themes.',
        projectUrl: 'https://tailwindcss.com/',
        licenseLabel: 'MIT',
        licenseUrl: 'https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE',
      },
      {
        id: 'tanstack-query',
        name: 'TanStack Query',
        creator: 'Tanner Linsley & contributors',
        description: 'Caches fetched data and stroke files in memory during each session.',
        projectUrl: 'https://tanstack.com/query',
        licenseLabel: 'MIT',
        licenseUrl: 'https://github.com/TanStack/query/blob/main/LICENSE',
      },
      {
        id: 'ts-fsrs',
        name: 'ts-fsrs',
        creator: 'open-spaced-repetition',
        description: 'Calculates flashcard review schedules using the FSRS algorithm.',
        projectUrl: 'https://github.com/open-spaced-repetition/ts-fsrs',
        licenseLabel: 'MIT',
        licenseUrl: 'https://github.com/open-spaced-repetition/ts-fsrs/blob/main/LICENSE',
      },
      {
        id: 'wanakana',
        name: 'WanaKana',
        creator: 'WaniKani / Tofugu',
        description: 'Converts romaji and kana for reading search in the library.',
        projectUrl: 'https://wanakana.com/',
        licenseLabel: 'MIT',
        licenseUrl: 'https://github.com/WaniKani/WanaKana/blob/master/LICENSE',
      },
    ],
  },
];

export function AttributionPage() {
  return (
    <div className="space-y-8">
      <header className="border-b border-outline-subtle pb-5">
        <h1 className="font-display text-3xl font-bold tracking-tight text-balance">
          Open Source Attribution for Kanji Go
        </h1>
      </header>

      <div className="space-y-6">
        {ATTRIBUTION_GROUPS.map((group) => {
          const sortedEntries = [...group.entries].sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
          );
          return (
            <section key={group.title} className="space-y-3">
              <h2 className="font-display text-xl font-bold text-on-surface">
                {group.title}
              </h2>

              <Card className="py-0 px-5 overflow-hidden">
                <Accordion allowsMultipleExpanded>
                  {sortedEntries.map((entry) => (
                    <AccordionItem key={entry.id} id={entry.id}>
                      <AccordionTrigger className="font-display text-base font-semibold py-4">
                        {entry.name}
                      </AccordionTrigger>
                      <AccordionContent className="text-base">
                        <div className="space-y-3">
                          <p className="text-on-surface/90 leading-relaxed">
                            {entry.description}
                          </p>

                          <p className="text-sm text-on-surface-subtle">
                            By {entry.creator}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm font-medium">
                            <a
                              href={entry.projectUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1.5 text-primary hover:underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-sm"
                            >
                              <span>Source</span>
                              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                            </a>
                            <a
                              href={entry.licenseUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1.5 text-on-surface-subtle hover:text-on-surface hover:underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-sm"
                            >
                              <span>{entry.licenseLabel}</span>
                              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                            </a>
                          </div>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </Card>
            </section>
          );
        })}
      </div>
    </div>
  );
}
