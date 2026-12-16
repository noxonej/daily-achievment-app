/**
 * Lists every English text that has a Lithuanian version (2026-12-16), so each dictionary language
 * (src/i18n/<code>.json) can be checked for missing texts. Run: node scripts/i18n-extract.cjs
 * Writes src/i18n/source/en.json: [[key, lithuanian, file], ...]. i18n.test.ts fails when a
 * language misses a key from this list (so new text can't slip in untranslated).
 *
 * Where texts come from:
 *  - L('en', 'lt') and Lf(en, lt, 'key {0}', args)        → the English text / the key
 *  - Lp(n, ['day', 'days'], [...]) and UNIT_LT              → "#plural day|days = ..." keys
 *  - ['en', 'lt'] pairs (challenge pool, labels)            → the English text
 *  - objects with lt / xLt next to label/name/text/title    → the English text
 *  - *_LT maps keyed by English, and X / X_LT twin lists    → the English text
 *  - i18n.ts keys and i18n-more.ts keys                    → "@key"
 */
const ts = require('typescript');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'src');
const SKIP = /(\.test\.|\/i18n\/|world\/px\/cars\.ts$|lib\/money\.ts$)/;
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(f) && !SKIP.test(p)) files.push(p);
  }
})(ROOT);

const out = new Map();
const LT_CHARS = /[ąčęėįšųūžĄČĘĖĮŠŲŪŽ„“]/;
const add = (key, lt, file) => {
  if (typeof key !== 'string' || !/[A-Za-z]/.test(key)) return;
  if (!key.startsWith('#plural ') && LT_CHARS.test(key)) return; // a Lithuanian text, not an English one (plural keys hold the Lithuanian forms on purpose)
  if (!out.has(key)) out.set(key, [key, lt ?? '', path.relative(ROOT, file)]);
};
const str = (n) => (n && ts.isStringLiteralLike(n) ? n.text : undefined);
const lpKey = (en, lt) => `#plural ${en.join('|')} = ${lt.join('|')}`;
const textOf = (n) => (n && (ts.isStringLiteralLike(n) ? n.text : ts.isTemplateExpression(n) ? n.getText().slice(1, -1) : undefined));

for (const file of files) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const lists = new Map();
  (function visit(n) {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const name = n.expression.text;
      const a = n.arguments;
      if (name === 'L' && a.length === 2 && str(a[0]) !== undefined) add(str(a[0]), textOf(a[1]), file);
      if (name === 'Lf' && a.length === 4 && str(a[2]) !== undefined) add(str(a[2]), textOf(a[1]), file);
      // usefulFacts.ts: F(id, cat, 'English', 'Lietuviškai')
      if (name === 'F' && a.length === 4 && str(a[2]) !== undefined && str(a[3]) !== undefined) add(str(a[2]), str(a[3]), file);
      if (name === 'Lp' && a.length === 3 && ts.isArrayLiteralExpression(a[1]) && ts.isArrayLiteralExpression(a[2])) {
        const en = a[1].elements.map(str);
        const lt = a[2].elements.map(str);
        if (en.every((x) => x !== undefined) && lt.every((x) => x !== undefined) && en.some(Boolean)) add(lpKey(en, lt), lt.join('|'), file);
      }
    }
    // ['English', 'Lietuviškai'] pairs
    if (ts.isArrayLiteralExpression(n) && n.elements.length === 2 && n.elements.every((e) => ts.isStringLiteralLike(e))) {
      const [en, lt] = n.elements.map(str);
      const ids = (/^[a-z][A-Za-z0-9]*$/.test(en) && /^[a-z][A-Za-z0-9]*$/.test(lt)) || /\\/.test(en); // ['bentF', 'bentB'] frame names, quickAdd regex pairs
      if (!ids && en !== lt && !LT_CHARS.test(en) && /[A-Za-z]/.test(en) && /\s|[A-Z]/.test(en + lt)) add(en, lt, file);
    }
    if (ts.isObjectLiteralExpression(n)) {
      const props = new Map(n.properties.filter(ts.isPropertyAssignment).map((p) => [p.name.getText().replace(/['"]/g, ''), p.initializer]));
      const lt = props.get('lt');
      if (lt && ts.isStringLiteralLike(lt)) {
        const en = ['en', 'label', 'name', 'text', 'title'].map((k) => str(props.get(k))).find((x) => x !== undefined);
        if (en !== undefined && !/^#?[0-9a-f]{3,8}$/i.test(lt.text)) add(en, lt.text, file);
      }
      if (lt && ts.isArrayLiteralExpression(lt)) {
        const [a0, a1] = lt.elements.map(str);
        add(str(props.get('title')) ?? str(props.get('name')), a0, file);
        add(str(props.get('description')) ?? str(props.get('text')) ?? str(props.get('blurb')), a1, file);
      }
      if (lt && ts.isObjectLiteralExpression(lt)) {
        for (const p of lt.properties.filter(ts.isPropertyAssignment)) add(str(props.get(p.name.getText())), str(p.initializer), file);
      }
      for (const [k, v] of props) if (/.Lt$/.test(k)) add(str(props.get(k.slice(0, -2))), str(v), file);
      // Lines whose Lithuanian sits in an id- or title-keyed map: motivation { title, body }, routines { name, blurb }
      if (/motivation/.test(file) && str(props.get('title')) && str(props.get('body'))) add(str(props.get('body')), '', file);
      if (/weekPlan/.test(file) && str(props.get('name')) && str(props.get('blurb'))) {
        add(str(props.get('name')), '', file);
        add(str(props.get('blurb')), '', file);
      }
    }
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      const name = n.name.text;
      let init = n.initializer;
      while (ts.isAsExpression(init) || ts.isSatisfiesExpression?.(init)) init = init.expression;
      // MORE_LT is read as "@key"; ROUTINE_LT / CATEGORY_LT are keyed by id, not by English text.
      if (/_LT$/.test(name) && !['MORE_LT', 'ROUTINE_LT', 'CATEGORY_LT'].includes(name) && ts.isObjectLiteralExpression(init)) {
        for (const p of init.properties.filter(ts.isPropertyAssignment)) {
          const key = ts.isStringLiteralLike(p.name) ? p.name.text : p.name.getText();
          const v = p.initializer;
          if (name === 'UNIT_LT' && ts.isArrayLiteralExpression(v)) add(lpKey([key, key], v.elements.map(str)), '', file);
          else if (ts.isStringLiteralLike(v)) add(key, v.text, file);
          else if (ts.isArrayLiteralExpression(v)) add(key, str(v.elements[0]), file);
        }
      }
      if (ts.isArrayLiteralExpression(init)) lists.set(name, init);
    }
    ts.forEachChild(n, visit);
  })(src);
  // X and X_LT twin lists: strings, or objects with title/text
  for (const [name, ltList] of lists) {
    if (!/_LT$/.test(name)) continue;
    const enList = lists.get(name.slice(0, -3)) ?? lists.get(name.slice(0, -3) + '_EN');
    if (!enList) continue;
    enList.elements.forEach((e, i) => {
      const l = ltList.elements[i];
      if (ts.isStringLiteralLike(e)) add(e.text, str(l), file);
      else if (ts.isObjectLiteralExpression(e) && l && ts.isObjectLiteralExpression(l)) {
        const lp = new Map(l.properties.filter(ts.isPropertyAssignment).map((p) => [p.name.getText(), p.initializer]));
        for (const p of e.properties.filter(ts.isPropertyAssignment)) if (ts.isStringLiteralLike(p.initializer) && /title|text|label|name/.test(p.name.getText())) add(p.initializer.text, str(lp.get(p.name.getText())), file);
      }
    });
  }
}

// Keyed UI strings (i18n.ts KEYS + i18n-more.ts) as "@key". Plural keys (x.one / x.other) become one "@x".
const i18nSrc = fs.readFileSync(path.join(ROOT, 'lib/i18n.ts'), 'utf8');
const keys = [...i18nSrc.slice(i18nSrc.indexOf('export const KEYS'), i18nSrc.indexOf('] as const')).matchAll(/'([\w.]+)'/g)].map((m) => m[1]);
const moreSrc = fs.readFileSync(path.join(ROOT, 'lib/i18n-more.ts'), 'utf8');
const moreEn = moreSrc.slice(moreSrc.indexOf('export const MORE_EN'), moreSrc.indexOf('} as const'));
const moreKeys = [...moreEn.matchAll(/^\s+'([\w.]+)':/gm)].map((m) => m[1]);
const atKeys = new Set();
for (const k of [...keys, ...moreKeys]) atKeys.add(/\.(one|few|many|other)$/.test(k) && moreKeys.includes(k) ? k.replace(/\.(one|few|many|other)$/, '') : k);
// English and Lithuanian of the keyed strings, read by running the modules is overkill: parse the literals.
const lit = (body, key) => {
  const m = body.match(new RegExp(`^\\s+'${key.replace(/\./g, '\\.')}':\\s*((?:'(?:\\\\.|[^'])*')|(?:"(?:\\\\.|[^"])*"))`, 'm'));
  return m ? eval(m[1]) : undefined;
};
const moreLt = moreSrc.slice(moreSrc.indexOf('const MORE_LT'));
const sBlock = (code) => {
  const start = i18nSrc.indexOf(`\n  ${code}: [`);
  const body = i18nSrc.slice(start, i18nSrc.indexOf('\n  ],', start));
  return [...body.matchAll(/'((?:\\.|[^'])*)'|"((?:\\.|[^"])*)"/g)].map((m) => eval(m[0]));
};
const sEn = sBlock('en');
const sLt = sBlock('lt');
for (const k of atKeys) {
  const i = keys.indexOf(k);
  let en;
  let lt;
  if (i >= 0) {
    en = sEn[i];
    lt = sLt[i];
  } else if (moreKeys.includes(k)) {
    en = lit(moreEn, k);
    lt = lit(moreLt, k);
  } else {
    const forms = ['one', 'few', 'many', 'other'].filter((f) => moreKeys.includes(`${k}.${f}`));
    en = forms.map((f) => `${f}: ${lit(moreEn, `${k}.${f}`)}`).join(' / ');
    lt = ['one', 'few', 'many', 'other'].map((f) => lit(moreLt, `${k}.${f}`)).filter(Boolean).map((x, j) => `${['one', 'few', 'many', 'other'][j]}: ${x}`).join(' / ');
  }
  out.set('@' + k, ['@' + k, lt ?? '', 'lib/i18n', en ?? '']);
}

const list = [...out.values()];
fs.mkdirSync(path.join(ROOT, 'i18n/source'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'i18n/source/en.json'), JSON.stringify(list, null, 0).replace(/\],\[/g, '],\n['));
console.log(`${list.length} texts`);
