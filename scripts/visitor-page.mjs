// Only the two notice pages link to each other. The phone handoff collects nothing itself, so it carries no notice links;
// its trailer contacts YouTube only after a tap, and says so beside the video.
const links = '<nav id="page-links"><a href="privacy.html">Privacy</a><a href="consent.html">Voice consent</a></nav>';

// The phone handoff keeps its share slot for the server to fill; notice pages put a plain description there.
const attribute = (text) => text.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const fillVisitorPage = (template, mark, { title, body, script = '', links: withLinks = false, share = false, description = '' }) =>
  template
    .replace('<!-- SHARE -->', () => (share ? '<!-- SHARE -->' : description ? `<meta name="description" content="${attribute(description)}">` : ''))
    .replaceAll('PANE_MARK', mark)
    .replace('PAGE_TITLE', title)
    .replace('<!-- ARTICLE -->', () => body)
    .replace('<!-- LINKS -->', () => (withLinks ? links : ''))
    .replace('<!-- BEHAVIOR -->', () => script);
