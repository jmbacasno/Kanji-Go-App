import { Link, useLocation, type LinkProps } from 'react-router-dom';

export interface KanjiDetailLocationState {
  from?: string;
}

const BACK_LABELS_BY_PATH: Record<string, string> = {
  '/': 'Back to Home',
  '/library': 'Back to Library',
  '/review': 'Back to Review',
  '/quiz': 'Back to Quiz',
  '/scanner': 'Back to Scanner',
  '/settings': 'Back to Settings',
  '/attribution': 'Back to Attribution',
};

function isSafeInternalPath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//')
  );
}

export function getKanjiBackDestination(state: unknown): string {
  const from = (state as KanjiDetailLocationState | null)?.from;
  return isSafeInternalPath(from) ? from : '/library';
}

export function getKanjiBackLabel(state: unknown): string {
  const from = (state as KanjiDetailLocationState | null)?.from;
  if (!isSafeInternalPath(from)) return 'Back to Library';

  const pathname = from.split(/[?#]/)[0] || '/';
  return BACK_LABELS_BY_PATH[pathname] ?? 'Back to Library';
}

export interface KanjiLinkProps extends Omit<LinkProps, 'to'> {
  character: string;
}

export function KanjiLink({ character, state, ...props }: KanjiLinkProps) {
  const location = useLocation();
  const originState: KanjiDetailLocationState = {
    from: `${location.pathname}${location.search}`,
    ...(typeof state === 'object' && state !== null
      ? (state as KanjiDetailLocationState)
      : undefined),
  };

  return (
    <Link
      to={`/kanji/${encodeURIComponent(character)}`}
      state={originState}
      {...props}
    />
  );
}
