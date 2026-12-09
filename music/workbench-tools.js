export const escapeText = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );

export function loadStyle(owner) {
  const href = new URL('./style.css', owner).href;
  if (
    Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(
      (link) => link.href === href,
    )
  )
    return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}

// Capture committed edits synchronously, including the last edit before project switching.
// The workspace owns write ordering and revision checks. An old receipt cannot mark a newer edit saved.
export function projectSaver(snapshot, save, onStatus) {
  let version = 0,
    saved = 0,
    pending = Promise.resolve(true);
  function commit() {
    const requested = ++version;
    onStatus('Saving…', false);
    let request;
    try {
      request = save(structuredClone(snapshot()));
    } catch (error) {
      request = Promise.reject(error);
    }
    pending = Promise.resolve(request)
      .then(() => {
        saved = Math.max(saved, requested);
        if (version === requested) onStatus('Saved', false);
        return true;
      })
      .catch((error) => {
        if (version === requested)
          onStatus(
            error?.message?.includes('another window')
              ? 'Newer copy exists. Export your edits before reopening.'
              : 'Changes waiting to save',
            true,
          );
        return false;
      });
    return pending;
  }
  return {
    commit,
    async finish() {
      if (saved === version) return true;
      return (await pending) || commit();
    },
  };
}

export function downloadFile(blob, name, extension, host = document.body) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download =
    (String(name)
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .trim()
      .slice(0, 90) || 'Project') +
    '.' +
    extension;
  host.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// The entrance can hand a display choice to a creative tool without putting a learner in the URL.
export function takeStudioDisplaySize() {
  const url = new URL(location.href);
  const size = url.searchParams.get('academySize');
  if (!['small', 'medium', 'large'].includes(size)) return null;
  url.searchParams.delete('academySize');
  history.replaceState(history.state, '', url);
  return size;
}
