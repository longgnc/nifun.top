// Keep two decoded tracks. Seek against server time even after a late download,
// returning from a suspended tab, or joining halfway through a song.
export function festivalMusic(ctx, master) {
  const cache = new Map();
  let live;
  function request(id) {
    let entry = cache.get(id);
    if (!entry || performance.now() > entry.retry) {
      entry = { retry: Infinity };
      cache.set(id, entry);
      fetch("/assets/festival/" + id + ".mp3")
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          entry.buffer = buffer;
        })
        .catch(() => {
          entry.retry = performance.now() + 8000;
        });
    }
    return entry.buffer;
  }
  function stop() {
    if (!live) return;
    live.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.035);
    live.source.stop(ctx.currentTime + 0.18);
    live = null;
  }
  return (track) => {
    if (!track?.volume) {
      stop();
      return;
    }
    const { song, time, next, volume } = track;
    if (live && (live.id !== song.id || Math.abs(ctx.currentTime - live.base - time) > 0.17))
      stop();
    for (const key of cache.keys()) if (key !== song.id && key !== next.id) cache.delete(key);
    const buffer = request(song.id);
    if (song.length - time < 5) request(next.id);
    if (!live && buffer && time < buffer.duration && ctx.state === "running") {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = 0;
      source.connect(gain).connect(master);
      source.start(ctx.currentTime, time);
      live = { source, gain, base: ctx.currentTime - time, id: song.id };
    }
    if (live && live.level !== volume) {
      live.gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.085);
      live.level = volume;
    }
  };
}
