import { siGithub, siGithubsponsors, siX } from 'simple-icons';

// Brand marks for the maker's links, from Simple Icons. Each link carries its own aria-label.
export const logos = { github: siGithub, x: siX, sponsor: siGithubsponsors } as const;

export function logoSvg(key: string) {
  const icon = logos[key as keyof typeof logos];
  if (!icon) throw new Error(`No logo named "${key}"`);
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${icon.path}"/></svg>`;
}

// Fills every link marked data-logo with its mark.
export function placeLogos(root: ParentNode = document) {
  for (const link of root.querySelectorAll<HTMLElement>('a[data-logo]')) link.innerHTML = logoSvg(link.dataset.logo!);
}
