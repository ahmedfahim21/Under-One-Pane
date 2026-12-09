// Treat the device class as the signal. A narrow desktop window and a touch laptop can both play.
export function isPhone(agent: string, mobileHint = false) {
  if (/iPad|Tablet|Silk\//i.test(agent)) return false;
  return mobileHint || /iPhone|iPod|Android[^)]*Mobile|Windows Phone|Opera Mini|BlackBerry|webOS/i.test(agent);
}
