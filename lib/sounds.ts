import { createLocalStorage, createPreference } from '@ui-sdk/core';
import { setEnabled, setVolume } from 'cuelume';

setEnabled(false);
setVolume(0.2);

const sounds = createPreference({
  attribute: 'data-interface-sounds',
  defaultValue: 'false',
  onValueChange: value => setEnabled(value === 'true'),
  storage: createLocalStorage('interface-sounds'),
  values: ['false', 'true'],
});

// oxlint-disable-next-line typescript/no-deprecated -- Only cuelume's LegacySoundName overload is deprecated; callers pass canonical SoundName.
export { play, unlock } from 'cuelume';
export { sounds };
