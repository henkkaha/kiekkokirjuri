import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderDayCards, renderDaySummary, tournamentTextReport } from '../tournament-view.js';
import { TOURNAMENT_MESSAGES, tournamentText } from '../tournament-messages.js';

const DAY = '2026-12-12';
function fixture() {
  const games = [
    { id:'home-match', home:'EKS Blue', away:'EVU', finished:true },
    { id:'away-match', home:'GrIFK', away:'EKS White', finished:false },
    { id:'unknown-match', home:'Team A', away:'Team B', finished:true },
  ];
  return {
    day:DAY, games, selection:{ 'home-match':'home', 'away-match':'away', 'unknown-match':null },
    stats:{
      matches:[
        { id:'home-match', game:games[0], side:'home', teamKey:'eks-blue', teamName:'EKS Blue', opponent:'EVU', goalsFor:4, goalsAgainst:2, finished:true },
        { id:'away-match', game:games[1], side:'away', teamKey:'eks-white', teamName:'EKS White', opponent:'GrIFK', goalsFor:1, goalsAgainst:3, finished:false },
      ],
      players:[
        { id:'blue58', teamKey:'eks-blue', teamName:'EKS Blue', n:'58', numbers:['58'], name:'Honkimaa', goals:2, assists:1, points:3, penaltyMinutes:2, matches:1, rank:1, identityIncomplete:false },
        { id:'white14', teamKey:'eks-white', teamName:'EKS White', n:'14', numbers:['14'], name:'Niemelä', goals:1, assists:1, points:2, penaltyMinutes:0, matches:1, rank:2, identityIncomplete:false },
      ],
      goalies:[
        { id:'blue29', teamKey:'eks-blue', teamName:'EKS Blue', n:'29', numbers:['29'], name:'Mikkola', saves:18, goalsAgainst:2, shotsAgainst:20, savePercentage:90, complete:true, matches:1 },
        { id:'white61', teamKey:'eks-white', teamName:'EKS White', n:'61', numbers:['61'], name:'Koponen', saves:0, goalsAgainst:3, shotsAgainst:3, savePercentage:0, complete:true, matches:1 },
      ],
      totals:{ matches:2, wins:1, draws:0, losses:0, goalsFor:5, goalsAgainst:5, saves:18, shots:27, penaltyMinutes:2 },
      issues:{ unknownScorers:0, unknownSaves:0, unknownGoalsAgainst:0, unnamedPlayers:0, ambiguousPlayers:0 },
    },
  };
}

test('all day-summary translations exist in both languages and preserve placeholders', () => {
  assert.ok(Object.keys(TOURNAMENT_MESSAGES).length >= 60);
  const placeholders = value => [...value.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map(match => match[1]).sort();
  for (const [source, translations] of Object.entries(TOURNAMENT_MESSAGES)) {
    for (const language of ['en', 'sv']) {
      assert.equal(typeof translations[language], 'string', `${language}: ${source}`);
      assert.ok(translations[language].trim(), `${language}: ${source}`);
      assert.deepEqual(placeholders(translations[language]), placeholders(source), `${language}: ${source}`);
      const values = Object.fromEntries(placeholders(source).map(key => [key, 'VALUE']));
      assert.doesNotMatch(tournamentText(source, values, language), /\{[A-Za-z][A-Za-z0-9_]*\}/);
    }
  }
});

test('every literal source used by the renderer has a catalog entry', () => {
  const source = readFileSync(new URL('../tournament-view.js', import.meta.url), 'utf8');
  const keys = [...source.matchAll(/(?:tr|tournamentText)\('([^']+)'/g)].map(match => match[1]);
  const constantKeys = [...source.matchAll(/const (?:localScope|ongoingNote|percentLegend|percentFormula|playerLegend) = '([^']+)'/g)].map(match => match[1]);
  const issueSources = [...source.matchAll(/\['(?:unknownScorers|unknownSaves|unknownGoalsAgainst|unnamedPlayers|ambiguousPlayers|duplicateMatches)', '([^']+)'\]/g)].map(match => match[1]);
  for (const key of [...keys, ...constantKeys, ...issueSources]) assert.ok(Object.hasOwn(TOURNAMENT_MESSAGES, key), key);
});

test('day cards offer stable actions and properly localized dates and match counts', () => {
  const f = fixture();
  const fi = renderDayCards([{ day:DAY, games:f.games }, { day:'2026-12-11', games:[f.games[0]] }], { language:'fi' });
  assert.equal((fi.match(/data-action="day-summary"/g) || []).length, 2);
  assert.match(fi, /data-day="2026-12-12"/);
  assert.match(fi, /12\. joulukuuta 2026/);
  assert.match(fi, /3 ottelua/);
  assert.match(fi, /1 ottelu/);
  assert.match(renderDayCards([{ day:DAY, games:f.games }], { language:'en' }), /12 December 2026/);
  assert.match(renderDayCards([{ day:DAY, games:f.games }], { language:'sv' }), /12 december 2026/);
  assert.equal(renderDayCards([]), '');
});

test('missing or invalid dates are visible and never rendered as an invalid datetime', () => {
  for (const day of ['', '2026-02-31', 'bad-date']) {
    const cards = renderDayCards([{ day, games:[{}] }]);
    assert.match(cards, /Ottelupäivä puuttuu/);
    assert.doesNotMatch(cards, /datetime=/);
    assert.match(tournamentTextReport({ day, language:'en' }), /Match date missing/);
  }
  assert.match(renderDayCards([{ day:'2028-02-29', games:[{}] }]), /datetime="2028-02-29"/);
});

test('checkboxes, side choices, corrections and export expose the exact application actions', () => {
  const html = renderDaySummary(fixture());
  for (const action of ['day-back', 'day-export']) assert.equal((html.match(new RegExp(`data-action="${action}"`, 'g')) || []).length, 1);
  for (const action of ['day-goalie-details', 'day-open-match']) assert.equal((html.match(new RegExp(`data-action="${action}"`, 'g')) || []).length, 3);
  assert.match(html, /data-day-game="home-match" checked/);
  assert.match(html, /data-day-game="away-match" checked/);
  assert.doesNotMatch(html, /data-day-game="unknown-match" checked/);
  assert.match(html, /data-day-side="home-match"><option value="">[\s\S]*?<option value="home" selected>/);
  assert.match(html, /data-day-side="away-match">[\s\S]*?<option value="away" selected>/);
  assert.match(html, /data-day-side="unknown-match"><option value="" selected>Valitse joukkue/);
  assert.match(html, /data-action="day-goalie-details" data-id="unknown-match"/);
  assert.match(html, /data-action="day-open-match" data-id="unknown-match"/);
  assert.match(html, /2 \/ 3 mukana/);
});

test('home-away scores keep their direction even when tracking the away team', () => {
  const html = renderDaySummary(fixture());
  assert.match(html, /day-match-score">4–2/);
  assert.match(html, /day-match-score">3–1/);
  const report = tournamentTextReport(fixture());
  assert.match(report, /EKS White 1–3 GrIFK · Kesken/);
});

test('all displayed names, dates, labels and attribute values are HTML-escaped', () => {
  const f = fixture();
  const hostileId = 'evil" data-forged="yes';
  const hostileName = '<img src=x onerror="alert(1)">';
  f.games[0] = { ...f.games[0], id:hostileId, home:hostileName, away:"O'Brien & <Away>" };
  f.selection = { [hostileId]:'home' };
  f.stats.matches = [{ ...f.stats.matches[0], id:hostileId, game:f.games[0], teamName:hostileName }];
  f.stats.players[0].name = hostileName;
  f.stats.players[0].n = '9" onfocus="alert(1)';
  f.stats.players[0].numbers = [f.stats.players[0].n];
  f.stats.goalies[0].name = '<script>alert(1)</script>';
  const html = renderDaySummary(f);
  assert.doesNotMatch(html, /<img|<script|data-forged="yes"|onfocus="alert/);
  assert.match(html, /data-day-game="evil&quot; data-forged=&quot;yes" checked/);
  assert.match(html, /data-id="evil&quot; data-forged=&quot;yes"/);
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.match(html, /O&#39;Brien &amp; &lt;Away&gt;/);
  const cards = renderDayCards([{ day:hostileId, games:[] }]);
  assert.doesNotMatch(cards, /data-forged="yes"/);
  assert.match(cards, /data-day="evil&quot; data-forged=&quot;yes"/);
});

test('separate teams remain identifiable in both player and goalie tables', () => {
  const f = fixture();
  const html = renderDaySummary(f);
  assert.match(html, /day-team-name">EKS Blue/);
  assert.match(html, /day-team-name">EKS White/);
  const report = tournamentTextReport({ ...f, language:'en' });
  assert.match(report, /Rank \| Number \| Player \| Team \| G \| A \| P \| PIM/);
  assert.match(report, /1 \| #58 \| Honkimaa \| EKS Blue \| 2 \| 1 \| 3 \| 2/);
});

test('unknown goalie percentages are a dash; true zero is a visible zero percentage', () => {
  const f = fixture();
  f.stats.goalies[0].savePercentage = null;
  f.stats.goalies[0].complete = false;
  f.stats.issues.unknownGoalsAgainst = 1;
  const html = renderDaySummary(f);
  assert.match(html, /Täydennä maalivahtitiedot/);
  assert.match(html, /Puutteelliset tiedot/);
  assert.match(html, /<strong>—<\/strong>/);
  assert.match(html, /<strong>0,0 %<\/strong>/);
  assert.doesNotMatch(html, /NaN|undefined|null/);
  const report = tournamentTextReport({ ...f, language:'en' });
  assert.match(report, /Mikkola \| EKS Blue \| 18 \| 2 \| — \| Incomplete data/);
  assert.match(report, /Koponen \| EKS White \| 0 \| 3 \| 0\.0 %/);
});

test('zero shots alone does not falsely ask the user to repair complete goalie information', () => {
  const f = fixture();
  f.stats.goalies = [{ ...f.stats.goalies[0], saves:0, goalsAgainst:0, shotsAgainst:0, savePercentage:null, complete:true }];
  const html = renderDaySummary(f);
  assert.doesNotMatch(html, /Täydennä maalivahtitiedot|day-review/);
  assert.match(html, /<strong>—<\/strong>/);
  assert.match(html, /— = ei laukauksia maalia kohti/);
});

test('incomplete goalie data never displays a numeric percentage even if a stale value is passed', () => {
  const f = fixture();
  f.stats.goalies = [{ ...f.stats.goalies[0], complete:false, savePercentage:95 }];
  assert.doesNotMatch(renderDaySummary(f), /95,0 %/);
  assert.doesNotMatch(tournamentTextReport(f), /95,0 %/);
});

test('missing attribution and player identity warnings show their actual counts', () => {
  const f = fixture();
  f.stats.issues = { unknownScorers:2, unknownSaves:3, unknownGoalsAgainst:4, unnamedPlayers:5, ambiguousPlayers:6 };
  const html = renderDaySummary(f);
  assert.match(html, /Maaleja ilman maalintekijää: 2\./);
  assert.match(html, /Torjuntoja ilman maalivahtia: 3\./);
  assert.match(html, /Päästettyjä maaleja ilman maalivahtia: 4\./);
  assert.match(html, /Pelaajarivejä ilman sukunimeä: 5\./);
  assert.match(html, /Ristiriitaisia pelaajarivejä: 6\./);
  const report = tournamentTextReport({ ...f, language:'sv' });
  assert.match(report, /Mål utan registrerad målskytt: 2\./);
  assert.match(report, /Motstridiga spelarrader: 6\./);
});

test('ongoing matches are visibly distinguished from completed-match win records', () => {
  const f = fixture();
  const html = renderDaySummary({ ...f, language:'en' });
  assert.match(html, /Wins, draws and losses count completed matches only/);
  assert.match(html, /Completed matches/);
  const report = tournamentTextReport({ ...f, language:'en' });
  assert.match(report, /Wins: 1 · Draws: 0 · Losses: 0 \(Completed matches\)/);
  assert.match(report, /EKS White 1–3 GrIFK · Ongoing/);
});

test('possible extra versions warn in both the view and text with the model count and explicit selection advice', () => {
  const f = fixture();
  f.stats.issues.duplicateMatches = 2;
  const messages = {
    fi:'Samasta ottelusta on mahdollisesti useita versioita: 2. Valitse mukaan vain oikea versio.',
    en:'Possible additional versions of the same match: 2. Include only the correct version.',
    sv:'Möjliga extra versioner av samma match: 2. Ta endast med rätt version.',
  };
  for (const [language, message] of Object.entries(messages)) {
    assert.ok(renderDaySummary({ ...f, language }).includes(message));
    assert.ok(tournamentTextReport({ ...f, language }).includes(message));
  }
  assert.match(renderDaySummary(f), /Tarkistettavat tiedot/);
  f.stats.issues.duplicateMatches = 0;
  assert.doesNotMatch(renderDaySummary(f), /Samasta ottelusta on mahdollisesti useita versioita/);
  assert.doesNotMatch(tournamentTextReport(f), /Samasta ottelusta on mahdollisesti useita versioita/);
});

test('no selection presents a usable empty state and keeps all match controls available', () => {
  const f = fixture();
  const html = renderDaySummary({ ...f, selection:{}, stats:{} });
  assert.match(html, /data-action="day-export" disabled/);
  assert.match(html, /Valitse vähintään yksi ottelu/);
  assert.match(html, /0 \/ 3 mukana/);
  assert.equal((html.match(/data-day-side=/g) || []).length, 3);
  assert.doesNotMatch(html, /NaN|undefined|null/);
});

test('English and Swedish summary and report are fully localized without changing saved names', () => {
  const f = fixture();
  for (const [language, heading, leaders, goalies] of [['en', 'Day summary', 'Scoring leaders', 'Goalies'], ['sv', 'Dagens sammanfattning', 'Poängliga', 'Målvakter']]) {
    const html = renderDaySummary({ ...f, language });
    const report = tournamentTextReport({ ...f, language });
    for (const text of [heading, leaders, goalies, 'Honkimaa', 'Niemelä']) {
      assert.ok(html.includes(text), text);
      assert.ok(report.includes(text), text);
    }
    for (const output of [html, report]) {
      assert.doesNotMatch(output, /Päivän kooste|Pistepörssi|Maalivahdit|Päästetyt|Puutteelliset tiedot|Valitse joukkue/);
      assert.doesNotMatch(output, /\{(?:count|home|away|selected|total)\}/);
    }
  }
});

test('text export contains full selected statistics, uncertainty and device scope with no markup', () => {
  const f = fixture();
  const report = tournamentTextReport(f);
  assert.match(report, /^KIEKKOKIRJURI — Päivän kooste\n12\. joulukuuta 2026/);
  assert.match(report, /Tehdyt – päästetyt: 5–5/);
  assert.match(report, /Laukaukset maalia kohti: 27 · Torjunnat: 18 · Jäähyminuutit: 2/);
  assert.match(report, /#29 \| Mikkola \| EKS Blue \| 18 \| 2 \| 90,0 %/);
  assert.match(report, /Tyhjän maalin osumat eivät kuulu maalivahdin lukuihin/);
  assert.match(report, /vain tällä laitteella olevat valitut ottelut/);
  assert.doesNotMatch(report, /<(?:section|table|div|span)|data-action=|PNG|https?:\/\//);
});

test('rendering and exporting never mutate selection, roster, events or computed statistics', () => {
  const f = fixture(), before = structuredClone(f);
  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.values(value).forEach(freeze);
    }
  }
  freeze(f);
  renderDayCards([{ day:f.day, games:f.games }]);
  renderDaySummary(f);
  tournamentTextReport(f);
  assert.deepEqual(f, before);
});
