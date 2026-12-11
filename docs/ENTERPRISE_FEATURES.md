# Enterprise Studio features

All 161 ACTIGEN features as an Enterprise Studio account sees them, from the role matrix and the feature ledger (`npm run ledger`) on 11 Dec 2026.

- **Built**: works end to end on your own files. **Built except AI**: everything works except the part an AI engine makes, which says "Not connected" until an engine key is added.
- Role columns: Full, Limited, View only, Request approval, Hidden (the server enforces these).

- **Hidden by default here:** 31 family and personal features (90, 91, 107–118 except 119/120, 121–134, 139, 143, 150: Memory Fun, story films, talking portraits, family pages and the like) are Hidden for every role until the Admin switches them on in **All features**. The role columns below are what applies once they are on. The list is in `shared/familyFeatures.ts`.

| No. | Feature                        | Area               | Built           | Admin   | Operator         | Checker   | Viewer    |
| --- | ------------------------------ | ------------------ | --------------- | ------- | ---------------- | --------- | --------- |
| 1   | Add anything                   | Platform and teams | Built           | Full    | Full             | Hidden    | Hidden    |
| 2   | Phone scan coach               | Platform and teams | Built           | Full    | Full             | Hidden    | Hidden    |
| 3   | Headstone reader               | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 4   | Microfilm reels                | Documents          | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 5   | Old tapes & films              | Audio              | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 6   | Family interview               | Audio              | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 7   | Event recording                | Audio              | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 8   | Rare recordings                | Audio              | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 9   | Whole-book capture             | Documents          | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 10  | Shoebox sorter                 | Documents          | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 11  | Hands-free archive mode        | Platform and teams | Built           | Full    | Full             | Hidden    | Hidden    |
| 12  | Album page splitter            | Image albums       | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 13  | Front and back pairing         | Image albums       | Built except AI | Full    | Full             | Hidden    | Hidden    |
| 14  | Page cleaner                   | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 15  | Microfilm rescue               | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 16  | Photo repair                   | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 17  | Photo colour                   | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 18  | Sound clean-up                 | Audio              | Built except AI | Full    | Full             | Limited   | View only |
| 19  | Film clean-up                  | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 20  | Before & after                 | Restoration        | Built except AI | Full    | Full             | Full      | View only |
| 21  | Speed & pitch fix              | Audio              | Built except AI | Full    | Full             | Limited   | View only |
| 22  | Crackle & dropout repair       | Audio              | Built except AI | Full    | Full             | Limited   | View only |
| 23  | Voices from music              | Audio              | Built except AI | Full    | Full             | Limited   | View only |
| 24  | Damage map                     | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 25  | Sharper film                   | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 26  | Faded ink revealer             | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 27  | Stain and yellowing removal    | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 28  | Page flattening                | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 29  | Shadow and glare removal       | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 30  | Fold and tear repair           | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 31  | Small-print sharpening         | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 32  | Edit by prompt                 | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 33  | Spot and foxing removal        | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 34  | Colour from records            | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 35  | Tintype and plate correction   | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 36  | Photo upscale                  | Restoration        | Built except AI | Full    | Full             | Limited   | View only |
| 37  | Handwriting reader             | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 38  | Over 100 languages             | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 39  | Old scripts                    | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 40  | Registers to tables            | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 41  | Keep the page look             | Documents          | Built except AI | Full    | Full             | Full      | Limited   |
| 42  | Newspaper clipper              | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 43  | Speech to words                | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 44  | Who is speaking                | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 45  | Signs in films                 | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 46  | Chapters                       | Audio              | Built           | Full    | Full             | Full      | View only |
| 47  | Subtitles                      | Audio              | Built           | Full    | Full             | Full      | View only |
| 48  | Corrections detector           | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 49  | Ink vs printed form            | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 50  | Edit papers by voice           | Documents          | Built except AI | Full    | Full             | Limited   | Hidden    |
| 51  | Edit photos by voice           | Image albums       | Built except AI | Full    | Full             | Limited   | Hidden    |
| 52  | Record type                    | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 53  | Facts finder                   | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 54  | Old dates                      | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 55  | Translation                    | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 56  | Short summary                  | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 57  | Unsure words                   | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 58  | Old place names                | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 59  | Checked twice                  | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 60  | Film timeline                  | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 61  | Scene descriptions             | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 62  | Things in films                | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 63  | Place clues                    | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 64  | Film dating                    | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 65  | Names & places heard           | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 66  | Sound moments                  | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 67  | Song finder                    | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 68  | Old words explained            | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 69  | Will and deed explainer        | Documents          | Built except AI | Full    | Full             | Full      | View only |
| 70  | Place time machine             | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 71  | Photo dating with reasons      | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 72  | Studio and photographer finder | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 73  | Photo format identifier        | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 74  | Objects as clues               | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 75  | Uniforms and insignia          | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 76  | Person pages                   | Family tree        | Built           | Full    | Full             | Limited   | View only |
| 77  | Face finder                    | Image albums       | Built except AI | Full    | Limited          | Limited   | Hidden    |
| 78  | Name spellings                 | Family tree        | Built           | Full    | Full             | Limited   | View only |
| 79  | Smart hints                    | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 80  | Family links                   | Family tree        | Built           | Full    | Full             | Limited   | View only |
| 81  | Family tree                    | Family tree        | Built           | Full    | Full             | Limited   | View only |
| 82  | Voice to tree                  | Family tree        | Built except AI | Full    | Full             | Hidden    | View only |
| 83  | Tree from records              | Family tree        | Built           | Full    | Full             | Limited   | View only |
| 84  | Voice finder                   | Audio              | Built except AI | Limited | Limited          | Limited   | Hidden    |
| 85  | Duplicate finder               | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 86  | Memory vs records              | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 87  | Census to tree                 | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 88  | Conflict board                 | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 89  | Proof report                   | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 90  | DNA bridge                     | Family tree        | Built except AI | Limited | Hidden           | Hidden    | Hidden    |
| 91  | Family resemblance hint        | Image albums       | Built except AI | Limited | Limited          | Limited   | Hidden    |
| 92  | Who’s missing                  | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 93  | Photo to record link           | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 94  | Photo to tape link             | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 95  | Same-day grouping              | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 96  | Ask your archive               | Platform and teams | Built except AI | Full    | Full             | Limited   | Limited   |
| 97  | Search by meaning              | Platform and teams | Built except AI | Full    | Full             | Limited   | Limited   |
| 98  | Search by face                 | Image albums       | Built except AI | Limited | Limited          | Limited   | Hidden    |
| 99  | Life timeline                  | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 100 | Records on a map               | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 101 | Jump to the moment             | Audio              | Built           | Full    | Full             | Full      | Limited   |
| 102 | Ask this film                  | Image albums       | Built except AI | Full    | Full             | Limited   | Limited   |
| 103 | Next questions                 | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 104 | Timeline gap finder            | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 105 | Brick-wall breaker             | Family tree        | Built except AI | Full    | Full             | Limited   | View only |
| 106 | Read aloud                     | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 107 | Story reel                     | Image albums       | Built except AI | Full    | Limited          | Hidden    | View only |
| 108 | Family book                    | Platform and teams | Built except AI | Full    | Request approval | Hidden    | View only |
| 109 | Family at a glance             | Family tree        | Built           | Full    | Full             | View only | View only |
| 110 | Memory page                    | Platform and teams | Built except AI | Full    | Limited          | Hidden    | View only |
| 111 | Living portrait                | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 112 | In their own voice             | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 113 | Reads their letter             | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 114 | Talk with Grandpa              | Family tree        | Built except AI | Full    | Full             | Hidden    | Limited   |
| 115 | Memory scenes                  | Restoration        | Built except AI | Full    | Request approval | Hidden    | View only |
| 116 | Highlights                     | Image albums       | Built except AI | Full    | Full             | View only | View only |
| 117 | Family podcast                 | Audio              | Built except AI | Full    | Limited          | Hidden    | View only |
| 118 | Letter film                    | Image albums       | Built except AI | Full    | Limited          | Hidden    | View only |
| 119 | Then and now                   | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 120 | Profile cut-out                | Image albums       | Built           | Full    | Full             | Limited   | View only |
| 121 | Memory Fun: talk               | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 122 | Memory Fun: sing               | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 123 | Memory Fun: dance              | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 124 | Memory Fun: any action         | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 125 | Memory Fun: group              | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 126 | Animated greeting card         | Image albums       | Built except AI | Full    | Request approval | Hidden    | View only |
| 127 | Grandpa through the years      | Restoration        | Built except AI | Full    | Request approval | Hidden    | View only |
| 128 | Me through the years           | Restoration        | Built except AI | Full    | Request approval | Hidden    | View only |
| 129 | Me in their time               | Restoration        | Built except AI | Full    | Request approval | Hidden    | View only |
| 130 | Same age, side by side         | Restoration        | Built except AI | Full    | Request approval | Hidden    | View only |
| 131 | Family face timeline           | Image albums       | Built except AI | Full    | Limited          | Limited   | Hidden    |
| 132 | Whose features?                | Image albums       | Built except AI | Full    | Limited          | Limited   | Hidden    |
| 133 | Family space                   | Platform and teams | Built           | Full    | View only        | Hidden    | Hidden    |
| 134 | Ask a relative                 | Platform and teams | Built           | Full    | Full             | Hidden    | Limited   |
| 135 | Hide living people             | Family tree        | Built           | Full    | View only        | View only | View only |
| 136 | Face permission                | Image albums       | Built           | Full    | Limited          | Hidden    | Limited   |
| 137 | Family tree file               | Family tree        | Built           | Full    | Request approval | Hidden    | Hidden    |
| 138 | One-click source               | Documents          | Built except AI | Full    | Full             | Full      | Limited   |
| 139 | Audio postcard                 | Audio              | Built except AI | Full    | Limited          | Hidden    | View only |
| 140 | Privacy blur                   | Image albums       | Built except AI | Full    | Limited          | View only | Hidden    |
| 141 | Audio description              | Audio              | Built except AI | Full    | Full             | Full      | View only |
| 142 | Share centre                   | Platform and teams | Built           | Full    | Limited          | Hidden    | View only |
| 143 | “On this day” email            | Platform and teams | Built           | Full    | View only        | Hidden    | Limited   |
| 144 | Change history                 | Platform and teams | Built           | Full    | Limited          | Limited   | Hidden    |
| 145 | Archive-safe copies            | Documents          | Built except AI | Full    | Full             | Full      | Limited   |
| 146 | Research diary                 | Platform and teams | Built           | Full    | Full             | Hidden    | Hidden    |
| 147 | Original always kept           | Restoration        | Built           | Full    | Full             | View only | View only |
| 148 | Voice kept safe                | Audio              | Built           | Full    | View only        | Hidden    | Hidden    |
| 149 | AI-fake detector               | Image albums       | Built except AI | Full    | Full             | Full      | View only |
| 150 | Memory Fun guardrails          | Platform and teams | Built except AI | Full    | View only        | Hidden    | Hidden    |
| 151 | Export everything              | Platform and teams | Built           | Full    | Request approval | Hidden    | Hidden    |
| 152 | Bulk processing                | Documents          | Built except AI | Full    | Limited          | Hidden    | Hidden    |
| 153 | Check queue                    | Documents          | Built           | Full    | Full             | Limited   | Hidden    |
| 154 | Volunteers                     | Platform and teams | Built           | Full    | Request approval | Hidden    | Hidden    |
| 155 | Client projects                | Platform and teams | Built           | Full    | Full             | Limited   | View only |
| 156 | Big collection view            | Platform and teams | Built           | Full    | Full             | View only | View only |
| 157 | Connect your systems           | Platform and teams | Built           | Full    | Hidden           | Hidden    | Hidden    |
| 158 | Your own brand                 | Platform and teams | Built           | Full    | Hidden           | Hidden    | Hidden    |
| 159 | Catalogue record               | Image albums       | Built except AI | Full    | Full             | Limited   | Hidden    |
| 160 | Connect your AI                | Platform and teams | Built except AI | Full    | Hidden           | Hidden    | Hidden    |
| 161 | Bring your own AI key          | Platform and teams | Built except AI | Full    | Hidden           | Hidden    | Hidden    |
