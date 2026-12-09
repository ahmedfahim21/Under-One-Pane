import { isPhone } from '../ui/phone.ts';
declare const PHONE_PAGE: string;
const hints = navigator as Navigator & { userAgentData?: { mobile: boolean } };
if (isPhone(navigator.userAgent, hints.userAgentData?.mobile)) {
  document.open();
  document.write(PHONE_PAGE);
  document.close();
} else {
  void import('./game.ts');
}
