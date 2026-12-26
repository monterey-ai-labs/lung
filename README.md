# what helped with this rare lung cancer?

Every published result we’ve checked for lung cancer with the EGFR D770delinsGY mutation: which treatments shrank tumors and which didn’t.

**[Open it](https://opentoken-projects.vercel.app/lung/)** · **[On OpenToken](https://opentoken2.vercel.app/p/lung)**

Want to change something? Fork it and open a pull request. If it works in the browser, it merges by itself and is live a couple of minutes later. More in [AGENTS.md](AGENTS.md).

This is the chart from the post. It’s a snapshot from 25 December 2026 with 14 treatment results from 6 published studies. One person can have several results, and the studies are too small to rank treatments. This isn’t medical advice.

## Where things are

Plain JavaScript. No build step.

| | |
|---|---|
| `app.js` | the chart, the treatments and the studies |
| `studies.json` | the counts from each study’s table, with its PubMed links |
| `tools/lung/` | the scripts that find the papers and check their tables |

To add a study, link the exact table and count each table once. Only use published results. Never add anything about a person that isn’t in the paper.

## Check the papers yourself

```sh
npm install htmlparser2@10 domutils@3
node tools/lung/find.mjs                                 # finds every open paper and rechecks the six tables
node tools/lung/corpus.mjs > .local/lung/corpus.log      # downloads the other papers
```

`source.mjs` reads the one table used from each study, leaves out the columns about patients, and compares an AI model’s count with the table. The model gets the instructions in `review.txt`. `triage.mjs` sorts the other papers by what they mention. `scan.mjs` and `service.py` are how OpenToken repeats the search every morning. They need its database, so they won’t run from here. The part that calls the model isn’t included.

## Sources

The code is MIT.

- Results: tables in the six papers listed in `studies.json`, read on [PubMed Central](https://pmc.ncbi.nlm.nih.gov). The papers belong to their authors and publishers.
- `lib/`: [Preact](https://preactjs.com), MIT. The icons in `icons.js` are from [Lucide](https://lucide.dev), ISC.
