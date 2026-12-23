# Design skills for Claude

Claude Code loads these automatically in every session on this repo. They change no app code.

| Skill | From | Version |
|---|---|---|
| `design-taste-frontend` | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) `skills/taste-skill` | 2.6.0 (bada7b7) |
| `taste-copywriting` | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) `skills/taste-copywriting` | 2.6.0 (bada7b7) |
| `ui-ux-pro-max` | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) `.claude/skills/ui-ux-pro-max` | 8b5fb8c |

Both are MIT licensed (LICENSE in each folder).

`design-taste-frontend` leaves out the upstream `assets/` folder (112 MB of stock photos, fonts and website templates). The skill's guidance, scripts and browser check are all here. To get the full kit, run `npx skills add Leonxlnx/taste-skill`.

To update: re-copy the folders from upstream. `.oxlintrc.json` ignores `.claude/**` so third-party scripts don't affect lint.
