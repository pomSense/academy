// Academy hands off a presentation choice. The classic typing account keeps its own saved size.
export function validDisplaySize(size) {
  return ['small', 'medium', 'large'].includes(size);
}
export function academyTypingSize(url) {
  const size = url.searchParams.get('academySize');
  return validDisplaySize(size) ? size : null;
}
export function classicTypingUrl(size, destination = '/typing/') {
  return validDisplaySize(size) ? destination + '?academySize=' + size : destination;
}
