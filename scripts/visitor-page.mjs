// Only the two notice pages link to each other. The phone handoff collects nothing itself, so it carries no notice links;
// its trailer contacts YouTube only after a tap, and says so beside the video.
const links = '<nav id="page-links"><a href="/privacy">Privacy</a><a href="/consent">Voice consent</a></nav>';

// The phone handoff keeps its share slot for the server to fill; notice pages drop it.
export const fillVisitorPage = (template, mark, { title, body, script = '', links: withLinks = false, share = false }) =>
  template
    .replace('<!-- SHARE -->', () => (share ? '<!-- SHARE -->' : ''))
    .replaceAll('PANE_MARK', mark)
    .replace('PAGE_TITLE', title)
    .replace('<!-- ARTICLE -->', () => body)
    .replace('<!-- LINKS -->', () => (withLinks ? links : ''))
    .replace('<!-- BEHAVIOR -->', () => script);
