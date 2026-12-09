// Only the two notice pages link to each other. The phone handoff collects nothing, so it carries no notice links.
const links = '<nav id="page-links"><a href="/privacy">Privacy</a><a href="/consent">Voice consent</a></nav>';

export const fillVisitorPage = (template, mark, { title, body, script = '', links: withLinks = false }) =>
  template
    .replaceAll('PANE_MARK', mark)
    .replace('PAGE_TITLE', title)
    .replace('<!-- ARTICLE -->', () => body)
    .replace('<!-- LINKS -->', () => (withLinks ? links : ''))
    .replace('<!-- BEHAVIOR -->', () => script);
