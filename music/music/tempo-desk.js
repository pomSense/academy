import { beatsIn } from './meter.js';
import { restoreTempos, tempoClock, validTempo } from './tempo-map.js';
import { renderSong } from './audio.js';

export function mountTempoDesk(host, { getScore, edit, player, stopOther }) {
  host.classList.add('tempo-desk');
  host.innerHTML = `<h2>Conductor’s tempo lane</h2>
    <p data-tempo-brief></p>
    <p class="tempo-axis"><span>Slower ↓</span><span>Tempo across the arrangement</span><span>↑ Faster</span></p>
    <svg data-tempo-graph tabindex="0" role="group" aria-label="Tempo curve. Press Enter to choose a beat and tempo." viewBox="0 0 640 126" preserveAspectRatio="none">
      <defs><pattern id="tempo-grid" width="40" height="25" patternUnits="userSpaceOnUse"><path d="M 40 0 H 0 V 25" fill="none" stroke="#c3d9e8" stroke-width="1"/></pattern></defs>
      <rect width="640" height="126" fill="url(#tempo-grid)"/>
      <polygon data-tempo-fill fill="#a7dde5" opacity=".50"/>
      <polyline data-tempo-curve fill="none" stroke="#145573" stroke-width="3" vector-effect="non-scaling-stroke"/>
      <g data-tempo-dots></g><line data-tempo-head x1="0" x2="0" y1="0" y2="126" stroke="#963e15" stroke-width="4" visibility="hidden"/>
    </svg>
    <p class="tempo-hint">Tap the curve to place a marker or drag a dot to reshape it. You can also choose a beat and tempo below.</p>
    <ol data-tempo-markings></ol>
    <div class="tempo-controls">
      <label>Tempo marker beat<select data-tempo-beat></select></label>
      <label>Arrival tempo<input data-tempo-value type="number" min="45" max="200" step="1" inputmode="numeric"/></label>
      <button type="button" data-tempo-set>Set tempo marker</button><button type="button" data-tempo-remove>Remove tempo marker</button>
    </div>
    <div class="tempo-transport">
      <button type="button" data-tempo-hear>Rehearse tempo changes</button>
      <button type="button" data-tempo-even>Compare steady tempo</button>
      <button type="button" data-tempo-judge>Check the entrance</button>
      <button type="button" data-tempo-stop disabled>Stop tempo rehearsal</button>
      <label><input type="checkbox" data-tempo-quiet/> Follow silently</label>
    </div>
    <output data-tempo-position aria-live="off"></output>
    <p data-tempo-feedback role="status"></p>`;
  const find = (q) => host.querySelector(q),
    select = find('[data-tempo-beat]'),
    value = find('[data-tempo-value]'),
    feedback = find('[data-tempo-feedback]'),
    stopButton = find('[data-tempo-stop]'),
    head = find('[data-tempo-head]'),
    positionOutput = find('[data-tempo-position]');
  let generation = 0,
    raf = 0,
    timer = 0,
    listening = false,
    lastSize = 0;
  function location(beat, meter, total) {
    if (beat === total) return 'End of bar ' + total / meter;
    return 'Bar ' + (1 + Math.floor(beat / meter)) + ' · Beat ' + (1 + (beat % meter));
  }
  function size(score) {
    return score.song.length * beatsIn(score);
  }
  function selected() {
    const score = getScore(),
      beat = Number(select.value),
      saved = score.tempoPoints?.find((p) => p.beat === beat);
    value.value =
      saved?.bpm ??
      Math.round(
        60000000 /
          tempoClock(score)
            .events.filter((p) => p.beat <= beat)
            .at(-1).us,
      );
    find('[data-tempo-remove]').disabled = !saved;
  }
  function refresh() {
    const score = getScore(),
      meter = beatsIn(score),
      total = size(score),
      cue = Math.max(1, Math.floor(score.song.length / 2) * meter);
    if (total !== lastSize) {
      const previous = Number(select.value);
      select.replaceChildren(
        ...Array.from(
          { length: total },
          (_, i) => new Option(location(i + 1, meter, total), String(i + 1)),
        ),
      );
      select.value = String(previous > 0 && previous <= total ? previous : cue);
      lastSize = total;
    }
    const entrance =
      score.duetParts?.[2] && score.song[cue / meter] === score.duetParts[2]
        ? 'Mara’s answering phrase'
        : 'the answering phrase';
    find('[data-tempo-brief]').textContent =
      'Leave a breath before ' +
      entrance +
      ' at ' +
      location(cue, meter, total).toLowerCase() +
      '. Bring the pulse down at least 15 BPM as you approach. Rehearse the entrance, then compare it at the opening tempo.';
    const points = [{ beat: 0, bpm: score.tempo }, ...(score.tempoPoints || [])],
      clock = tempoClock(score);
    const plotted =
      points.at(-1).beat === total ? points : [...points, { beat: total, bpm: points.at(-1).bpm }];
    const x = (beat) => 6 + (628 * beat) / total,
      y = (bpm) => 112 - ((bpm - 45) * 98) / 155;
    const line = plotted.map((p) => x(p.beat) + ',' + y(p.bpm)).join(' ');
    find('[data-tempo-curve]').setAttribute('points', line);
    find('[data-tempo-fill]').setAttribute('points', '6,126 ' + line + ' 634,126');
    find('[data-tempo-dots]').replaceChildren(
      ...points.map((p) => {
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', x(p.beat));
        dot.setAttribute('cy', y(p.bpm));
        dot.setAttribute('r', 4);
        dot.setAttribute('fill', '#103d59');
        return dot;
      }),
    );
    const rows = points.map((p, i) => {
      const li = document.createElement('li');
      const motion =
        i === 0
          ? points.length === 1
            ? 'Steady'
            : 'Opening'
          : p.bpm < points[i - 1].bpm
            ? 'Ritardando'
            : p.bpm > points[i - 1].bpm
              ? 'Accelerando'
              : 'Hold';
      li.textContent =
        location(p.beat, meter, total) +
        ' · ' +
        p.bpm +
        ' BPM · ' +
        motion +
        ' · ' +
        clock.seconds(p.beat).toFixed(2) +
        '\u00a0s';
      return li;
    });
    find('[data-tempo-markings]').replaceChildren(...rows);
    selected();
  }
  function stop() {
    generation++;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    if (listening) player.stop();
    listening = false;
    stopButton.disabled = true;
    head.setAttribute('visibility', 'hidden');
    positionOutput.textContent = '';
  }
  function set(remove, originalBeat = null) {
    const score = getScore(),
      beat = Number(select.value),
      bpm = value.valueAsNumber;
    if (!remove && !validTempo(bpm)) {
      feedback.textContent = 'Enter a whole tempo from 45 to 200 BPM.';
      return;
    }
    stop();
    stopOther();
    edit(() => {
      const points = (score.tempoPoints || []).filter(
        (p) => p.beat !== beat && p.beat !== originalBeat,
      );
      if (!remove) points.push({ beat, bpm });
      score.tempoPoints = restoreTempos(points, size(score));
    });
    refresh();
    feedback.textContent = remove
      ? 'Tempo marker removed.'
      : location(beat, beatsIn(score), size(score)) + ' now arrives at ' + bpm + ' BPM.';
  }
  async function rehearse(steady) {
    stop();
    stopOther();
    const id = ++generation,
      score = structuredClone(getScore());
    if (steady) score.tempoPoints = [];
    const clock = tempoClock(score),
      meter = beatsIn(score),
      total = size(score),
      duration = clock.seconds(total);
    const quiet = find('[data-tempo-quiet]').checked;
    listening = true;
    stopButton.disabled = false;
    feedback.textContent =
      (quiet ? 'Silent rehearsal. ' : '') +
      (steady ? 'Steady opening tempo.' : 'Following your tempo lane.');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function mark(seconds) {
      if (id !== generation) return;
      const beat = Math.min(total, Math.max(0, clock.beatAt(seconds)));
      const where = location(Math.floor(beat + 0.000001), meter, total);
      if (positionOutput.textContent !== where) positionOutput.textContent = where;
      if (!still) {
        head.setAttribute('visibility', 'visible');
        const x = 6 + (628 * beat) / total;
        head.setAttribute('x1', x);
        head.setAttribute('x2', x);
      }
    }
    function done() {
      if (id !== generation) return;
      stop();
      feedback.textContent = 'Rehearsal complete.';
    }
    if (quiet) {
      const start = performance.now();
      function draw() {
        if (id !== generation) return;
        const elapsed = (performance.now() - start) / 1000;
        if (elapsed >= duration) done();
        else {
          mark(elapsed);
          raf = requestAnimationFrame(draw);
        }
      }
      draw();
      return;
    }
    try {
      await player.warmup();
      if (id !== generation) return;
      const buffer = await renderSong(score);
      if (id !== generation) return;
      const started = await player.reference(buffer, (fraction) =>
        mark(fraction * buffer.duration),
      );
      if (id === generation && started) timer = setTimeout(done, (buffer.duration + 0.08) * 1000);
    } catch {
      if (id === generation) {
        stop();
        feedback.textContent =
          'Audio is unavailable. Choose Follow silently to rehearse the timing.';
      }
    }
  }
  find('[data-tempo-judge]').onclick = () => {
    const score = getScore(),
      meter = beatsIn(score),
      total = size(score);
    const cue = Math.max(1, Math.floor(score.song.length / 2) * meter),
      clock = tempoClock(score);
    const opening = score.tempo,
      slow = clock.events.filter((p) => p.beat <= cue).at(-1).bpm;
    const at = clock.seconds(cue),
      even = (cue * 60) / opening;
    if (opening < 60) {
      feedback.textContent =
        'For this rehearsal choose an opening tempo of at least 60 BPM. You can then make room to slow by 15 BPM.';
      return;
    }
    if (!score.tempoPoints?.some((p) => p.beat === cue) || slow > opening - 15 || at <= even) {
      feedback.textContent =
        'Try placing a slower marker at ' +
        location(cue, meter, total) +
        '. Compare its arrival with the steady opening pulse.';
      return;
    }
    feedback.textContent =
      'The phrase arrives at ' +
      Math.round(slow) +
      ' BPM, ' +
      (at - even).toFixed(2) +
      ' seconds later than the steady entrance. Listen for the extra space before the answer.';
  };
  const graph = find('[data-tempo-graph]');
  let drag = null;
  function coordinates(e) {
    const rect = graph.getBoundingClientRect(),
      score = getScore(),
      total = size(score);
    const x = ((e.clientX - rect.left) * 640) / rect.width,
      y = ((e.clientY - rect.top) * 126) / rect.height;
    return {
      beat: Math.max(1, Math.min(total, Math.round(((x - 6) * total) / 628))),
      bpm: Math.max(45, Math.min(200, Math.round(45 + ((112 - y) * 155) / 98))),
    };
  }
  function abortDrag() {
    if (!drag) return;
    const id = drag.id;
    select.value = drag.selected;
    drag = null;
    if (graph.hasPointerCapture(id)) graph.releasePointerCapture(id);
    selected();
    feedback.textContent = 'Marker edit cancelled.';
  }
  graph.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    const rect = graph.getBoundingClientRect(),
      score = getScore();
    const nearest = (score.tempoPoints || []).find((p) => {
      const x = rect.left + ((6 + (628 * p.beat) / size(score)) * rect.width) / 640;
      const y = rect.top + ((112 - ((p.bpm - 45) * 98) / 155) * rect.height) / 126;
      return Math.hypot(e.clientX - x, e.clientY - y) <= 12;
    });
    drag = { id: e.pointerId, original: nearest?.beat, selected: select.value };
    graph.focus({ preventScroll: true });
    graph.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  graph.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { beat, bpm } = coordinates(e);
    select.value = String(beat);
    value.value = bpm;
    feedback.textContent =
      'Place at ' + location(beat, beatsIn(getScore()), size(getScore())) + ' · ' + bpm + ' BPM';
  };
  graph.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { beat, bpm } = coordinates(e),
      old = drag.original;
    drag = null;
    graph.releasePointerCapture(e.pointerId);
    select.value = String(beat);
    value.value = bpm;
    set(false, old);
  };
  graph.onpointercancel = graph.onlostpointercapture = abortDrag;
  graph.onkeydown = (e) => {
    if (e.key === 'Escape' && drag) {
      abortDrag();
      e.preventDefault();
    }
    if (e.key === 'Enter') {
      select.focus();
      e.preventDefault();
    }
  };
  select.onchange = selected;
  find('[data-tempo-set]').onclick = () => set(false);
  find('[data-tempo-remove]').onclick = () => set(true);
  find('[data-tempo-hear]').onclick = () => rehearse(false);
  find('[data-tempo-even]').onclick = () => rehearse(true);
  find('[data-tempo-quiet]').onchange = stop;
  stopButton.onclick = () => {
    stop();
    feedback.textContent = 'Tempo rehearsal stopped.';
  };
  host.querySelectorAll('button,select,input').forEach((e) => (e.tabIndex = 0));
  refresh();
  return { refresh, stop };
}
