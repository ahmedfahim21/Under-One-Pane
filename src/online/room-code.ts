// Room codes are read aloud and typed by hand: six characters with no look-alikes (no 0/O, 1/I),
// shown as two groups of three. 32^6 is about a billion codes, so private rooms can't be guessed.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newRoomCode(taken: (code: string) => boolean = () => false) {
  for (;;) {
    const picks = crypto.getRandomValues(new Uint8Array(6));
    const chars = [...picks].map((n) => alphabet[n % alphabet.length]).join('');
    const code = chars.slice(0, 3) + '-' + chars.slice(3);
    if (!taken(code)) return code;
  }
}

// Accepts a code typed any way: lower case, spaces, with or without the hyphen.
export function normalizeRoomCode(input: string) {
  const chars = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return chars.length === 6 ? chars.slice(0, 3) + '-' + chars.slice(3) : input.trim();
}
