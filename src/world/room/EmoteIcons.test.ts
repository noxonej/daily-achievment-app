import { describe, expect, it } from 'vitest';
import { EMOTES } from '../char/anim';
import { EMOTE_ART } from './EmoteIcons';

describe('pixel emote icons', () => {
  it('every emote in the menu has a 16×16 pixel icon and no emoji', () => {
    for (const e of EMOTES) {
      const g = EMOTE_ART[e.id];
      expect(g, e.id).toBeTruthy();
      expect(g!).toHaveLength(16);
      for (const row of g!) expect(row).toMatch(/^[khsStTpPyw.]{16}$/);
      expect(Object.keys(e)).not.toContain('icon');
    }
  });
});
