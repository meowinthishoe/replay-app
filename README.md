# Surf

[ibemeowing.xyz/surf](https://www.ibemeowing.xyz/surf) as a desktop app for Windows and macOS: watch replays in 3D, see your stats, look up maps and players, port ksf maps to Momentum Mod.

It works things out on your own computer: it reads the replays, asks Momentum Mod and ksf for the stats itself, and keeps everything it has opened, so that works without a connection too. The site is only used for what it alone has (the points saved every hour, runs Momentum Mod doesn't keep any more), or when something you never opened before can't be worked out here. 3D maps are always made on your computer, from Momentum Mod's own files, and drawn by its graphics card.

## Install

The files are on the repo's Releases page, or under a finished run in Actions → build.

**Windows**: run `Surf-…-win-x64.exe`. Windows says it doesn't know the app: **More info → Run anyway**. That's because it isn't signed, which takes a paid certificate.

**macOS** (13 or newer): open `Surf-…-mac-arm64.dmg` (M1 and newer) or `-x64.dmg` (Intel), drag Surf to Applications and open it. macOS blocks it the first time, for the same reason: **System Settings → Privacy & Security → Open Anyway**.

Version 1.0.0 also came for Linux:

- **Ubuntu, Debian, Mint**: `sudo apt install ./Surf-1.0.0-linux-amd64.deb`. **Any other Linux**: `chmod +x` the `.AppImage` and open it.

**Updates**: on Windows, the app looks for a new version every time you open it and every few hours (and with *look for updates* in the settings), downloads it, and offers to restart into it. It gets them from this repo's Releases page, which it can only read while the repo is public. Version 1.0.0 can't do this yet: install a newer one over it, it keeps the settings. On a Mac the app can't update itself without that certificate: download the new version and put it over the old one, the settings stay.

## Using it

- **Who are you?** It asks the first time: a Steam ID, a name or a profile link. That's whose stats, pbs and maps "mine" are. *Skip* works too: replays, maps and look-ups don't need it, and the pages with your own stats ask again.
- **The sidebar** has your own pages at the top, and under them a switch between Momentum Mod's pages and ksf's. It follows the page you open. Pick which pages are in it, and which are pinned to the top, in the settings or by right-clicking one. Folded (Ctrl+B), it has icons for the main ones. Both have your stats, looking up a player, compare, recommend (what to play next), completion, and *in depth*: every map in one table, with your time, place, and which stages and bonuses are done.
- **Group times**: click the group on a map (like *g5*) in your lists, or open the map's page: the time for the record, the top 10 and every group, on Momentum Mod and ksf (ksf's groups are estimates), and how much faster you'd need to be.
- **Goals**, under your Momentum Mod stats: a place or a time on a map, a points total or a number of maps, and how far you are. A points total also says when you'll get there at the pace of the last four weeks. They're kept on this computer, apart from the ones set on the site.
- **Since last time**: what happened while you were away: places you lost, new pbs of the players you follow, new maps, and the goals you're closest to. The app starts with it when you've been away for more than four hours (off in the settings).
- **Record history**, on every map's page: how the Momentum Mod record came down, who had it and for how long, with your pb next to it. ksf doesn't keep its old records.
- **Following**: players whose new pbs you want to see, on Momentum Mod and ksf at once. Add them on that page (a name, a profile link or a Steam ID) or with *follow* on their stats. The app looks every ten minutes while it's running, and the sidebar says how many pbs are new. They're also under your own stats. Whoever is on a ksf server right now is at the top of the page, with the map and a button to join.
- **Tonight**: a short list of maps to play, on Momentum Mod, ksf or both (from your goals, maps you're faster on in the other game, almost finished maps, places you're close to and what's next), or for you and somebody you follow (ones neither of you has finished, and ones where your times are close), and what you played the last time, on Momentum Mod if there's anything, or on ksf: maps, new pbs, points and time, as a picture to share. It's added up from the replays in the game's folder and your pbs, so runs the game saved nothing of aren't in it.
- **Your replays**: every surf run in Momentum Mod's replays folder. Tick a few on the same map to race them, or open a run's *recap*: each stage against your pb and the record, with buttons that loop the worst one or put it on your practice list. *Make room* moves your old, slower runs to the recycle bin; your fastest runs and everything the app still uses stay.
- **Get faster**, from the runs the game saved: a *practice list* of stages (looped in 3D with a ghost: the record, someone just ahead of you, or the next group up; ticked off by itself once you're faster there), your *best possible time* on each map (your best go at every stage, added up, next to what you usually get, and as one ghost to race), how your strafing changes over time, and the mistakes that come back in most of your last 20 runs.
- **Map diary**: notes on a map, every run you finished there and how your time came down. The notes also show under the map's replays. *Add note* in a replay pins one to a moment: it shows over the view when playback gets there.
- **Points plan**: how many more points you want, and the fewest maps that are likely to get you there, on Momentum Mod or ksf. New maps, and ksf's groups, are estimates. It compares your times on both games too: a map where the other game has your better time, or your only one, says about which place and points you'd get here (for one you haven't finished here, with a guess of your time), and all of them are listed under the plan. A map's page says the same about that map.
- **Places at risk**: your top 10 places on both games, the ones where somebody is closest behind you first.
- **Your level**, on Momentum Mod or ksf: the group you usually get on linear and staged maps, short and long ones and every tier, and what holds you back the most. Under it are old pbs that are worse than what you usually get now, with about the time and points you'd get (a guess from your newest pbs).
- **Your map lists**: like “to learn” or “with friends”. *Tonight* can pick from them, and the app can say when a ksf server plays a map on one, or when somebody sets a new record on one. Single maps can be watched for new records too, there or on the map's page.
- **Your week**: points, runs, new pbs and the groups you moved up in the last seven days, next to the week before, with a picture to share.
- **Your year**: a square for every day you played, what you did in it, and a picture of it to share.
- **Rivals**: you against someone you follow, or anyone: the maps where they're ahead, the easiest to take back first.
- **ksf servers**: what each one is playing, how many are on, how long is left, whether you've finished the map, who you follow is on it, and a button to join.
- **Second screen** (the screen icon at the bottom left): a small window with your last run against your pb and the record, and the time you need for the next group and the top 10, for next to the game, with your diary notes on that map (not in OBS). On a ksf server it shows your times on that map instead, and your new pbs a few minutes after you set them (ksf only keeps best times, so other runs don't show). Right-click it to keep it over other windows, or to keep it on one game. In the settings it can also be put at an address on your own computer, for OBS.
- **Backup**, in the settings: your goals, notes, map lists, practice list, followed players and notifications in one file, for a new computer.
- **Notifications**: a followed player's new pb, or when they get on a ksf server, a new record on a map you watch, a record or top 10 place you lost, a goal that's done, a run you just finished, a new map on Momentum Mod, a newer version of a map you ported, and ksf servers playing a map you haven't finished (pick the tiers) or always want to hear about. Your computer looks it all up itself, not the site. For that the app stays next to the clock when you close the window; both are in the settings. The Mac app isn't signed by Apple, so macOS may not show its notifications.
- **Save clip**, in a replay with A and B set: that part as a video. It fits on Discord (10 MB) up to about 55 seconds.
- **Search box** (Ctrl+K): a map (`surreal`), its world record (`surreal wr`), a page of the app (`rivals`, `ksf completion`), a player, or a pasted link from the site, Momentum Mod, ksf or Steam. A typo in a map's name still suggests it.
- **Port to momentum**: ksf maps for Momentum Mod with their timer zones, like [port.ibemeowing.xyz](https://port.ibemeowing.xyz), but they go straight into the game by themselves. A map or zones you already have are only replaced if you say so. Once a day it looks whether there's a newer version of the ones you ported, with a button that gets it.
- **Replay files**: double-click a `.mtv` file, drop it on the window, or use *open replay file* (Ctrl+O). Ctrl+L opens the replay finder for the map you played last.
- **Save it for the game**, under a replay, puts it straight into Momentum Mod's replays folder.
- **Settings** (Ctrl+,): whose stats "my stats" are, how much disk space to use, and the notifications.

The first time, the app works out every rank by itself in the background, which takes a while with it open (Momentum allows 200 questions a minute; it carries on where it was if you close it). Until then it asks the site as well.

## Working on it

```
npm ci
npm start          # the app, straight from this folder
npm test           # quick checks
npm run smoke      # starts the real app and tries the main things (needs a connection)
npm run dist       # makes the Windows installer, in dist/
npm run dist:mac   # makes the macOS ones, on a Mac
```

- `site/` is made from the surf parts of the site's own repo (musicsite, private) by `npm run sync`. Only what the app uses comes along, put together and without comments; the rest of the site stays out, and `scripts/stand-ins/` has small replacements for the few things the surf code uses of it. The sync stops, and `npm test` fails, if a key, a login, an address of an account or one of the site's settings is in it (`scripts/private.mjs`). Never edit it here: change the site, then run `npm run sync` (it expects musicsite next to this folder, or takes its path) and make a new version. What should differ only in the app is a line in `EDITS` in `scripts/sync.mjs`; the sync stops when one no longer fits.
- `src/main.js` is the window, `src/worker.js` the background processes, `src/answers.js` decides between this computer and the site, `src/gate.js` keeps to Momentum's limit, `src/port.js` puts ported maps into the game, `src/following.js` looks for new pbs of the players followed (`src/following-page.js` shows them), `src/alerts.js` decides on the notifications, `src/library.js` reads the replays folder, `src/recap.js` and `src/session.js` work out a run's recap and tonight, `src/viewer.js` adds races, clips and notes to the site's viewer, `src/mine.js` answers the pages about your own runs (`src/best.js`, `src/join.js`, `src/practice.js`, `src/study.js`, `src/history.js`), `src/worth.js` and `src/whatif.js` say what a time would get, `src/speed.js` how fast a run left the start, `src/ksf-now.js` is the second screen's ksf half, `src/hotkey.js` its keys, `src/discord.js` puts the ksf map on your Discord profile (`src/playing.js` says if the game is open), `src/overlay.js` is the second screen for OBS, `src/backup.js` the backup file, `src/kit.js` what the app's own pages share, `src/shell/` is the sidebar, `src/sidebar.js` the list of its pages, `src/since.js` is since last time, `src/records.js` finds a map's old records and new maps, `src/ahead.js` who's just ahead of me or behind me, `src/points.js` makes the points plan, `src/both.js` compares my times on both games, `src/level.js` says what I'm good at, which old pbs I'd beat and the next times to go for, `src/pace.js` when a points goal is reached, `src/week.js` adds up my week, `src/two.js` picks maps for two, `src/ported.js` looks for newer versions of ported maps, `src/lists.js` keeps my map lists, `src/settings.js` the settings (with a copy next to them, `settings.json.old`, for when the file is damaged), `src/moments.js` the notes at a moment, `src/clean.js` picks the replays that can go.
- `src/beta-maps.json` is the list of Momentum's beta maps a new computer starts from (`src/beta.js`): `npm run beta-maps` makes a new one (a minute or two), which is good to do before a new version. `npm test` fails when the site's code wouldn't take it.
- **Memory**: the page is put away (`rest` in `src/main.js`, `src/rest.js` in the page) once nobody has seen the window for five minutes, and opened again where it was. The background processes are let go when nothing is asked (`src/backend.js`). `SURF_REST=<seconds> npm start` puts it away sooner, to try it.
- **Trying the updates** without installing: `SURF_UPDATES=<a .yml file saying where to look> npm start` (see `src/updates.js`).
- **A new version**: raise `version` in `package.json`, write what changed at the top of `src/changes.json` (the app shows it after the update; `npm test` fails without it), and merge it into the default branch. GitHub sees there's no tag for that version yet, makes and tries the Windows installer and the macOS app, and releases them with what you wrote. Nothing is released when a check fails: fix it and merge that. (Tagging it by hand, or a release made on the Releases page, still works.) By hand, a release needs the `.exe`, its `.blockmap` and `latest.yml`: without that last one the app doesn't see it.
- The Linux version isn't made after 1.0.0. The code still runs there, and `electron-builder.yml` has its settings, for if it's wanted later.
