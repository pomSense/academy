// Both the hosted player and the portable field guide put only verified bytes
// into an audio element. A valid recording for another caption must fail here.
export async function verifiedVoiceBlob(bytes, sha256) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hash = Array.from(digest, value => value.toString(16).padStart(2, '0')).join('');
  if (hash !== sha256) throw new Error('Recording does not match the approved performance');
  return new Blob([bytes], { type:'audio/mpeg' });
}

// Verification precedes assigning a source to the decoder. Superseding a
// request aborts it and drops the verified blob when its playback ends.
const pending = new WeakMap();
export function stopRecordedAudio(audio) {
  pending.get(audio)?.abort();
  audio.pause();
}
export async function playRecordedAudio(audio, take, packedBytes) {
  stopRecordedAudio(audio);
  const life = new AbortController();
  const { signal } = life;
  let blobUrl;
  pending.set(audio, life);
  function release() {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    if (pending.get(audio) === life) pending.delete(audio);
  }
  signal.addEventListener('abort', release, { once: true });
  const done = () => life.abort();
  try {
    let bytes = packedBytes;
    if (!bytes) {
      const response = await fetch(take.url, { signal, credentials:'omit', mode:'same-origin', redirect:'error' });
      if (!response.ok) throw new Error('Recording unavailable');
      bytes = await response.arrayBuffer();
    }
    const blob = await verifiedVoiceBlob(bytes, take.sha256);
    if (signal.aborted) return;
    blobUrl = URL.createObjectURL(blob);
    audio.addEventListener('ended', done, {once:true, signal});
    audio.addEventListener('error', done, {once:true, signal});
    audio.src = blobUrl;
    await audio.play();
  } catch (error) {
    if (signal.aborted) return;
    done();
    throw error;
  }
}
