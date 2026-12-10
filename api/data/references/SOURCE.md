# Reference name lists — provenance

These lists are loaded by `cargo run --bin seed_references`. They contain only names
retrieved from public sources on 2026-12-09; no names were written by hand.

| File | Rows | Source | License |
|---|---|---|---|
| `authors.txt` | 13,494 | Wikidata: 2,564 Iranian authors (`P27 = Q794`) + 10,930 foreign literary authors with a Persian Wikipedia article; Persian labels (`rdfs:label @fa`) | CC0 |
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

# foreign authors (appended 2026-12-10): one query per occupation, excluding
# Iranian citizenship and requiring a Persian Wikipedia article for notability
SELECT DISTINCT ?item ?article WHERE {
  ?item wdt:P106 wd:Q6625963.            # novelist (repeated for poet Q49757,
                                        # playwright Q214917, essayist Q11774202,
                                        # children's writer Q4853732,
                                        # short-story writer Q15949613)
  FILTER NOT EXISTS { ?item wdt:P27 wd:Q794 }
  ?article schema:about ?item; schema:isPartOf <https://fa.wikipedia.org/>.
}
# poets were fetched per country of citizenship (P27) and unioned, because a
# single ordered query exceeds the WDQS 60 s limit; labels for all items were
# then read from the Wikidata API (wbgetentities, fa labels).
```

The broad occupation `writer` (`Q36180`) was deliberately excluded from the
foreign set: with a Persian Wikipedia article it returns ~18k biographies,
mostly politicians and scientists, which would flood the author suggestions.
Specific literary occupations keep the list to authors.

Notes:

- Names are stored exactly as published in the source, including parenthetical
  disambiguators such as «(مترجم)». Duplicate names after Persian normalization are
  collapsed by the seeder.
- These are starting suggestions, not an exhaustive census. The catalog continues to
  grow from member listings, and the seeder never overwrites names created by members.
- The publisher list intentionally excludes the Wikipedia category «ناشران دانشگاهی در
  ایران», whose members are universities rather than publishing-house names.
