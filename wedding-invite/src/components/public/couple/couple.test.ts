import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LangProvider } from '../../../lib/LangProvider';
import NepaliCouple, { CoupleStory } from './NepaliCouple';
import { SCENES } from './sceneMeta';

describe('NepaliCouple', () => {
  for (const s of SCENES) {
    it(`renders the ${s} scene with an accessible label and both characters`, () => {
      const html = renderToStaticMarkup(createElement(NepaliCouple, { scene: s, groomName: 'Nishav', brideName: 'Ankita' }));
      expect(html).toContain('role="img"');
      expect(html).toContain('Nishav &amp; Ankita');
      expect(html).toContain('#34303c'); // groom's Dhaka topi
      expect(html).toContain('#c4263c'); // bride's red pallu
      expect(html).not.toMatch(/NaN|undefined/);
    });
  }
  it('renders the cropped badge and the story switcher', () => {
    expect(renderToStaticMarkup(createElement(NepaliCouple, { crop: 'heads' }))).toContain('viewBox="40 36 240 190"');
    const story = renderToStaticMarkup(createElement(LangProvider, null, createElement(CoupleStory)));
    expect(story.match(/role="tab"/g)).toHaveLength(5);
  });
});
