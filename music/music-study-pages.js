export const mixPages = { guided: 'automation-rise', changed: 'automation-fade' };

export function mixStudyForSkill(skill) {
  if (skill === 'music-automation-guided') return { ...mixPages, sheet: mixPages.guided };
  if (skill === 'music-automation-first' || skill === 'music-automation-revised')
    return { ...mixPages, sheet: mixPages.changed };
  return null;
}

export const stereoPages = {guided:'stereo-stage', changed:'stereo-return'};
export function stereoStudyForSkill(skill) {
  if (skill === 'music-stereo-guided') return {...stereoPages, sheet:stereoPages.guided};
  if (skill === 'music-stereo-first' || skill === 'music-stereo-revised')
    return {...stereoPages, sheet:stereoPages.changed};
  return null;
}

export const groovePages = { guided: 'sixteenth-groove' };

export const pedalPages = { guided: 'piano-pedal' };
