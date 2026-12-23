# Sources for The Rest of It (Gate 0)

Checked on: 2026-12-24 (IST). Rule from the brief: if a page disagrees with section 4, the page wins.
Raw copies of the sources are in `docs/sources/`.

## How each source was opened

| Source | URL | How it was read on 2026-12-24 |
|---|---|---|
| Louvre, Paris | https://collections.louvre.fr/en/ark:/53355/cl010062860 and `.json` | Live, HTTP 200 (page and JSON) |
| Yale, New Haven | https://artgallery.yale.edu/collections/objects/43515 | Live page answered 403 (bot check) to curl and the fetch tool. Read the Wayback Machine copy of 17 Nov 2026 (snapshot 20261117230722). Live IIIF manifest read directly (HTTP 200) |
| Yale manifest | https://manifests.collections.yale.edu/yuag/obj/43515 | Live, HTTP 200 |
| NGA, Washington | https://www.nga.gov/artworks/41645-death-and-miser | Live (curl got 403 bot check; read through the fetch tool) |
| Boijmans, Rotterdam | https://www.boijmans.nl/en/collection/artworks/1556/the-pedlar | Live (curl got 429; read through the fetch tool) |
| Europeana, Rotterdam | https://www.europeana.eu/en/item/2063630/NE_280_003 | Live through the fetch tool. The full description text was also read from the page's metadata and from a Wayback copy (31 May 2023) |
| Commons, Paris | https://commons.wikimedia.org/wiki/File:Jheronimus_Bosch_011.jpg | Live, Commons API HTTP 200 |
| Commons, Rotterdam | https://commons.wikimedia.org/wiki/File:Jheronimus_Bosch_112.jpg | Live, Commons API HTTP 200 |

## The pieces

| ID | Title (as source gives it) | Museum number | Height x width | Position (per sources) | Status |
|---|---|---|---|---|---|
| paris | "La Nef des fous" (English page shows no "Ship of Fools"; Yale names it "Ship of Fools") | RF 2218 | 0,58 m x 0,33 m (58 x 33 cm) | "Fragment supérieur de la face intérieure du volet gauche" | Match |
| new_haven | An Allegory of Intemperance | 1959.15.22 | 34.9 x 31.4 x 1.6 cm (unframed) | bottom of left wing (Paris says "partie inférieure du volet") | Match |
| middle | Unknown | None | Unknown | Middle | Not checkable (lost) |
| washington | Death and the Miser | 1952.5.33 | overall: 93 × 31 cm | Right wing per Paris and Yale | Match, see note 1 |
| rotterdam | The Pedlar | 1079 (OK) | Height 71 cm, Length 70,6 cm | Outside of both wings | Match |

Note 1: NGA's own description says: "The panel may have been the left wing of an altarpiece". Paris and Yale call it the right wing. Our layout follows Paris and Yale. If a visitor asks, say so honestly. NGA dates it "c. 1485/1490", the Louvre dates Paris "1475 - 1500", Yale "ca. 1495–1500". "About 1500" in the brief is fine as a loose date, not a quoted one.

## What each museum says, with exact short quotes

### Paris (Louvre), text in French
Source: https://collections.louvre.fr/en/ark:/53355/cl010062860.json (field `description`)

| Brief claim | Exact quote (under 15 words) | Status |
|---|---|---|
| Top of the left wing | "Fragment supérieur de la face intérieure du volet gauche" | Match |
| Yale piece is the bottom and joins it exactly | "Le fragment de Yale, partie inférieure du volet, se raccorde exactement" | Match |
| Washington is the right wing | "le volet droit (également dédoublé) est la Mort de l’avare (Washington)" | Match |
| Outside of the wings is in Rotterdam | "Sur les faces extérieures desdits volets" ... "se voit le Colporteur (Rotterdam)" | Match |
| Centre is lost | "un triptyque dont le centre est perdu" | Match |
| Yale piece given as 39 x 31 cm | "du panneau de Yale (H. 0. 39 ; L. 0. 31)" | Match |

### New Haven (Yale)
Source: https://artgallery.yale.edu/collections/objects/43515 (Wayback copy 17 Nov 2026)

| Brief claim | Exact quote | Status |
|---|---|---|
| With the Ship of Fools it formed the left wing | "it formed the left wing of a triptych (now dismantled)" | Match |
| Washington is the right wing | "The right wing of the triptych, Death and the Miser" | Match |
| Centre missing, most likely the other deadly sins | "The missing central panel most likely represented the remaining sins" | Match |
| Does not mention Rotterdam | "Rotterdam" appears only in a bibliography entry's place of publication ("(Rotterdam, the Netherlands: A. A. Balkema, 1949)") | Match in substance |

### Washington (NGA)
Source: https://www.nga.gov/artworks/41645-death-and-miser

| Brief claim | Exact quote | Status |
|---|---|---|
| Audio says it may have been part of an altarpiece | "It may have been part of an altarpiece" | Match |
| Audio says questions are unanswered | "we are left with many unanswered questions" | Match (exact) |
| Description and audio do not name the other pieces | Description and transcript name no Louvre, Yale or Rotterdam piece | Match |
| Reading list has a 1984 article | "Morganstern, Anne. \"The Rest of Bosch's Ship of Fools.\" Art Bulletin 66, no. 2 (June 1984): 295-302" | Match |
| Rights: free and public domain | "This object’s media is free and in the public domain." | Match |

### Rotterdam (Boijmans)
Own page: https://www.boijmans.nl/en/collection/artworks/1556/the-pedlar
- Text: "This vagabond or pedlar with mismatched shoes is symbolic of man on his path through life." No mention of a triptych, wings or sawing. Match with brief.

Europeana: https://www.europeana.eu/en/item/2063630/NE_280_003
- Full description, verbatim: "The painting originally covered the exterior of the wings of a triptych. It acquired its present shape when it was sawn into an octagon in the 19th century. As on the exterior of the Haywain-Triptych in this room, the pedlar wanders through a sinful world. In this case there is a brothel on the left. We will never know whether the pedlar has just emerged, is passing by or perhaps thinking of turning back."
- It names no other museum and no other panel of this triptych. It only compares with the Haywain Triptych. So Rotterdam's desk links its piece to "a triptych's wings", not to Paris, Yale or Washington.
- Quotes for claims: "originally covered the exterior of the wings of a triptych" and "sawn into an octagon in the 19th century". Match.
- Rights of the Europeana image: CC BY-NC-SA 4.0. Do not use it; use the Commons file.

## Images

| Piece | Source | Rights at source | Direct file | Status |
|---|---|---|---|---|
| washington | NGA IIIF | "free and in the public domain" | https://api.nga.gov/iiif/03ee67ee-dd0e-443f-84ef-ede5f62ce0cd/full/!1600,1600/0/default.jpg (HTTP 200, JPEG 536x1600) | Match |
| new_haven | Yale | "No Copyright - United States" (canvas metadata); manifest "Copyright Statement: Public domain" | Larger image exists: https://images.collections.yale.edu/iiif/2/yuag:e86363e7-824b-4fab-8b37-617930df1849/full/1200,/0/default.jpg (HTTP 200, 1200x1315). Original 4878x5347. The `!1600,1600` size form returned 504 once; `1200,` worked | Larger image found |
| new_haven thumbnail | https://media.collections.yale.edu/thumbnail/yuag/e86363e7-824b-4fab-8b37-617930df1849 | same | HTTP 200, 438x480; 307 redirect to an S3 link with `X-Amz-Expires=60` | Match (redirect expires in 60 s) |
| paris | Commons File:Jheronimus_Bosch_011.jpg | "Public domain" (pd), Copyrighted: False | https://upload.wikimedia.org/wikipedia/commons/a/a2/Jheronimus_Bosch_011.jpg (1540x2874) | Match |
| paris, Louvre's own photos | Louvre JSON | All marked © (GrandPalaisRmn / photographers) | do not use | Match |
| rotterdam | Commons File:Jheronimus_Bosch_112.jpg | "Public domain" (pd), Copyrighted: False | https://upload.wikimedia.org/wikipedia/commons/4/4e/Jheronimus_Bosch_112.jpg (1969x2000) | Match |

## Checks

1. Height check: 58 + 34.9 = 92.9; 93 - 92.9 = 0.1 cm. Passes (<= 1 cm).
2. Conflict check: Paris says Yale is "H. 0. 39" (39 cm); Yale says 34.9 cm. Both confirmed.

## Differences from brief section 4

- No fact changed. Every number, title, museum number and claim matches.
- Wording notes only: the Louvre page gives the title only as "La Nef des fous"; NGA's own text calls its panel possibly "the left wing of an altarpiece"; Yale's text names Rotterdam only in a bibliography line.
- Yale live page could not be opened directly (403); verified from a 17 Nov 2026 archive copy plus the live IIIF manifest.
