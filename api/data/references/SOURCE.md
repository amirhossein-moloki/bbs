# Reference name lists — provenance

These lists are loaded by `cargo run --bin seed_references`. They contain only names
retrieved from public sources on 2026-12-09; no names were written by hand.

| File | Rows | Source | License |
|---|---|---|---|
| `authors.txt` | 2,564 | Wikidata: humans with Iranian citizenship (`P27 = Q794`) and one of the writer/poet/novelist/playwright/essayist/children's-writer/short-story-writer occupations, Persian label (`rdfs:label @fa`) | CC0 |
| `translators.txt` | 824 | Wikidata: humans with Iranian citizenship and occupation translator (`P106 = Q333634`), Persian label | CC0 |
| `publishers.txt` | 105 | Persian Wikipedia categories «شرکت‌های انتشاراتی کتاب ایران» and «شرکت‌های انتشاراتی ایران» (article pages only) | CC BY-SA 4.0 |

Queries used for Wikidata (via `https://query.wikidata.org/sparql`):

```sparql
# authors
SELECT DISTINCT ?item ?itemLabel WHERE {
  ?item wdt:P31 wd:Q5; wdt:P27 wd:Q794; wdt:P106 ?occ.
  VALUES ?occ { wd:Q36180 wd:Q49757 wd:Q6625963 wd:Q214917
                wd:Q11774202 wd:Q4853732 wd:Q15949613 }
  ?item rdfs:label ?itemLabel. FILTER(LANG(?itemLabel) = "fa")
}

# translators
SELECT DISTINCT ?item ?itemLabel WHERE {
  ?item wdt:P31 wd:Q5; wdt:P27 wd:Q794; wdt:P106 wd:Q333634.
  ?item rdfs:label ?itemLabel. FILTER(LANG(?itemLabel) = "fa")
}
```

Notes:

- Names are stored exactly as published in the source, including parenthetical
  disambiguators such as «(مترجم)». Duplicate names after Persian normalization are
  collapsed by the seeder.
- These are starting suggestions, not an exhaustive census. The catalog continues to
  grow from member listings, and the seeder never overwrites names created by members.
- The publisher list intentionally excludes the Wikipedia category «ناشران دانشگاهی در
  ایران», whose members are universities rather than publishing-house names.
