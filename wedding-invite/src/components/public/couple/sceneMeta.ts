export type Scene = 'hands' | 'smile' | 'walk' | 'celebrate' | 'romance';
export const SCENES: Scene[] = ['hands', 'smile', 'walk', 'celebrate', 'romance'];

/** Spoken label for screen readers. */
export const SCENE_LABEL: Record<Scene, string> = {
  hands: 'Bride and groom holding hands',
  smile: 'Bride and groom smiling at each other',
  walk: 'Bride and groom walking together',
  celebrate: 'Bride and groom celebrating',
  romance: 'Bride and groom, arm in arm',
};

/** Caption shown under the scene: [Nepali, English]. */
export const SCENE_CAPTION: Record<Scene, [string, string]> = {
  hands: ['हातमा हात', 'Hand in hand'],
  smile: ['मुस्कानमा मुस्कान', 'Smiling together'],
  walk: ['जीवनको यात्रा सँगै', 'Walking life together'],
  celebrate: ['खुशीको उत्सव', 'Celebrating love'],
  romance: ['माया र आशीर्वाद', 'Love and blessings'],
};
