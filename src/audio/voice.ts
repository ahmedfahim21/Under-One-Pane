import bank from '../../assets/audio/manifest.json' with { type: 'json' };
const recordings = new Map(bank.entries.filter((e) => e.kind === 'dialogue').map((e) => [e.hook, e.id]));

// One voice at a time. The game clock also lets a rejoining player hear the rest of a sentence.
export function dialogueTrack(
  context: () => AudioContext | undefined,
  destination: () => AudioNode,
  decode: (id: string) => Promise<AudioBuffer>,
) {
  let active = '',
    serial = 0,
    source: AudioBufferSourceNode | undefined;
  function stop() {
    if (!active && !source) return;
    serial++;
    active = '';
    if (source) {
      source.stop();
      source = undefined;
    }
  }
  function say(line: string, elapsed: number) {
    const id = recordings.get(line),
      ctx = context();
    if (!ctx || ctx.state !== 'running' || !id) {
      if (active) stop();
      return;
    }
    if (active === id) return;
    stop();
    active = id;
    const token = serial,
      start = ctx.currentTime;
    void decode(id)
      .then((data) => {
        if (token !== serial) return;
        const offset = Math.max(0, elapsed + ctx.currentTime - start);
        if (offset >= data.duration) return;
        const node = ctx.createBufferSource();
        node.buffer = data;
        node.connect(destination());
        source = node;
        node.onended = () => {
          node.disconnect();
          if (source === node) source = undefined;
        };
        node.start(0, offset);
      })
      .catch((err) => console.error('Could not play dialogue ' + id, err));
  }
  return { say, stop, playing: () => !!source };
}
