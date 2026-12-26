# Seiscientos

Spanish trivia in a little old 600. The rarer your answer, the further your croqueta drives.

The files in this folder are the website. It has no server, no accounts and no tracking. Trips and stats stay in each player's browser.

## Add an answer or a question

1. Edit the lists in `bank/`. Each question starts with `@`. The lines under it hold the answers, from the most common (`1:`) to the single best one (`G:`). Separate answers with `;` and spellings of one answer with `|`.
2. Rebuild and check:

```bash
python3 tools/build_bank.py && node tools/test_match.js
```

3. Stamp the files, so browsers load the new ones:

```bash
python3 tools/release.py
```

## Credits

The lettering is a trimmed copy of the open-source Fusion Pixel font. See `pixel-license.txt`.
