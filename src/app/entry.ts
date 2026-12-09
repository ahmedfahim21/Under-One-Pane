import { isPhone } from '../ui/phone.ts';
import { showHandoff } from '../ui/handoff.ts';
declare const PHONE_PAGE: string;
const hints = navigator as Navigator & { userAgentData?: { mobile: boolean } };
if (isPhone(navigator.userAgent, hints.userAgentData?.mobile)) {
  const page = new DOMParser().parseFromString(PHONE_PAGE, 'text/html');
  // The offline game already carries the same theme and licensed fonts.
  page.getElementById('pane-theme')!.replaceWith(document.getElementById('pane-theme')!);
  document.documentElement.replaceChildren(page.head, page.body);
  showHandoff();
} else {
  void import('./game.ts');
}
