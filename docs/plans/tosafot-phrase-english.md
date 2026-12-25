# Tap a Tosafot word, read the published English of its phrase

Status, 2026-12-24: phases 1, 2 and 4 are built on the branch `rashi-tosafot-english`. Nothing is merged.

## The idea

A tapped word in the Tosafot column used to get a one-word translation from a model. Where a person has already published an English Tosafot, the reader should get that instead: the tap selects the whole phrase the translator worked with and shows his English for it.

Two rules:

1. **Only published, human translations.** Nothing is translated, reworded or filled in by a model.
2. **No English is better than the wrong phrase's English.** A phrase that cannot be matched to the printed words is dropped, and those words behave as they did before.

## The source

Sefaria carries Rabbi Ephraim Piekarski's translation (tosfosinenglish.com) under CC-BY-NC. It is written phrase by phrase: a line of Hebrew, its English, the next line of Hebrew. His own Hebrew lines are what make the matching possible without a model.

| Tractate | Comments | Pages reached | Tosafot words covered |
|---|---|---|---|
| Gittin | 529 | 93 pages between 2a and 78b | 98.7% |
| Kesubos | 343 | every page from 2a to 31a | 97.8% |
| Bava Basra | 495 | 90 pages between 2a and 47b | 99.4% |

"Covered" counts the words of the comments that have a translation, not of the whole tractate.

## How it works

1. `lib/tosafot-english/parse.ts` reads his text into phrases. It leaves out his overview, footnotes, summary and questions, which are notes and not a translation of the words.
2. `lib/tosafot-english/match.ts` lines the phrases up with the printed words, in order. It knows that אע"ג is אף על גב, כו' is כולי, and פא. is פא,א. A phrase is kept only when at least 70% of it is found together.
3. `GET /api/tosafot-english/:tractate/:page` reads the page from Sefaria and saves the phrases under the new key `tosafot-en:v1`. If Sefaria's licence for the version ever changes, the route returns nothing.
4. The popup shows the English, his name, the licence and a link to the full comment. The Word button still gives the ordinary one-word translation.

No existing cache key, prompt or recipe changes.

## Phases

- [x] **1. Match** every published phrase on Sefaria in this layout.
- [x] **2. Show it** in the word popup, on desktop and phone.
- [ ] **3. More tractates from the same translator.** His site has the full text for many more Tosafot in PDF files, in the same layout. At least 1,639 comments that Sefaria lacks in English appear there, in Pesachim, Shabbos, Bava Kamma, Kiddushin, Bava Metzia, Kesubos, Makkos and Gittin. Four sample PDFs downloaded, and the two that were read have the same Hebrew and English lines, with a few Hebrew letters lost. The links for Bava Kamma and Bava Metzia are written differently and still need work. No full PDF text is saved yet, only his short summaries. These need his permission before the text goes in a public repository.
- [x] **4. Whole-comment English.** Another 856 comments have a human translation on Sefaria with no Hebrew lines in it: 431 by Jan Buckler (CC-BY) and 425 by Sefaria volunteers (CC0). They cannot be tied to a few words, so a tap opens the English of the whole comment. All 887 candidates were read against their Hebrew by AI reviewers first; 30 were filed under the wrong comment, unfinished, or not a translation, and are listed in `lib/tosafot-english/left-out.ts`. One more has no licence.
- [ ] **5. Tosafot with no published English** stay as they are.

Left out on purpose: versions with an unknown licence, a version labelled as ChatGPT's, and two in French.

## Open questions

- CC-BY-NC allows this on a non-commercial fork, which is where it is going, as long as the credit stays. If it is ever offered to the main repo, the maintainer should confirm the site is non-commercial.
- Phase 3 needs his permission, and it would help to get a better source than PDF if he has one.
