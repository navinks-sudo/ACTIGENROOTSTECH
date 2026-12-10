// Connect: prepared examples, one for each feature number (76 to 95). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const CONNECT: readonly SampleData[] = [
  {
    no: 76,
    name: 'Person pages',
    shows: 'One page for Nora: her facts with where each came from, and a life timeline.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        heading: 'Nora Walsh, née Hart (sample page)',
        picture: 'wedding',
        facts: [
          {
            label: 'Born',
            value: '1880, Eastbourne, England',
            sure: 'medium',
            source: '1900 census; her sister Ellen’s portrait card',
          },
          {
            label: 'Came to America',
            value: '1899, alone, aged 19',
            sure: 'medium',
            source: 'Edward’s tape, 4:20',
          },
          {
            label: 'Married',
            value: '1903, St. Louis, to James Walsh',
            sure: 'high',
            source: 'Wedding portrait; marriage entry',
          },
          {
            label: 'Died',
            value: '1960, St. Louis',
            sure: 'high',
            source: 'Death certificate',
          },
        ],
      },
      {
        kind: 'timeline',
        heading: 'Her life, from 14 records',
        items: [
          {
            year: 1880,
            label: 'Born in Eastbourne',
            detail: 'England',
            source: '1900 census',
            sure: 'medium',
          },
          {
            year: 1899,
            label: 'Arrives in New York',
            detail: 'Alone, aged 19',
            source: 'Edward’s tape, 4:20',
            sure: 'medium',
          },
          {
            year: 1903,
            label: 'Marries James',
            detail: 'St. Louis',
            source: 'Wedding portrait',
            sure: 'high',
          },
          {
            year: 1913,
            label: 'Runs the family store',
            detail: 'With James',
            source: 'Store photograph',
            sure: 'medium',
          },
          {
            year: 1926,
            label: 'Margaret and Rose',
            detail: 'Her daughters',
            source: 'Family Bible list',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 77,
    name: 'Face finder',
    shows: 'Finds the same person across photos and films.',
    ai: true,
    blocks: [
      {
        kind: 'faces',
        picture: 'sisters',
        marks: [
          {
            x: 64.8,
            y: 41.1,
            w: 19.4,
            h: 26.2,
            label: 'Person A',
            state: 'permission',
          },
          {
            x: 13.9,
            y: 36.9,
            w: 25.4,
            h: 34.2,
            label: 'Person B',
            state: 'permission',
          },
        ],
        also: ['mother', 'home1946'],
        note: 'Boxes prepared earlier. Names are only suggested for people who agreed.',
      },
    ],
  },
  {
    no: 78,
    name: 'Name spellings',
    shows: 'Spellings that sound alike gathered as one family name, with the matching sound shown.',
    ai: false,
    blocks: [
      {
        kind: 'table',
        heading: 'Spellings found for one family name',
        columns: ['Spelling', 'Where it appears', 'Sounds like'],
        rows: [
          ['Hart', 'Passenger list, 1899', 'H630'],
          ['Hurt', 'Census sheet, line 14', 'H630'],
          ['Heart', 'Letter, 1921', 'H630'],
          ['Walsh', 'Marriage entry, 1903', 'W420'],
          ['Welsh', 'City directory, 1913', 'W420'],
        ],
        caption: 'Names with the same sound code are suggested as one family name. The code is a plain rule, not AI.',
      },
      {
        kind: 'suggestions',
        heading: 'To decide',
        items: [
          {
            title: 'Treat Hart, Hurt and Heart as one family name?',
            reason: 'All three sound alike and appear beside Nora’s sister Ellen in two records.',
            sure: 'high',
          },
          {
            title: 'Treat Walsh and Welsh as one family name?',
            reason: 'Same sound, same street, the city directory lists the same trade.',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 79,
    name: 'Smart hints',
    shows: '“This record may mention your great-grandmother.”',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'census',
        items: [
          {
            title: 'This record may mention a great-grandmother',
            reason: 'Same first name and townland; ages differ by 2',
            sure: 'medium',
          },
          {
            title: 'A letter may be from the same street',
            reason: 'House number matches',
            sure: 'medium',
          },
          {
            title: 'A photo may show this wedding',
            reason: 'Date written on the back',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 80,
    name: 'Family links',
    shows: 'Parent and partner links, each suggested with the line that supports it, waiting for a yes.',
    ai: false,
    blocks: [
      {
        kind: 'suggestions',
        heading: 'Links ready to confirm',
        items: [
          {
            title: 'Edward Walsh is a son of James and Nora',
            reason: 'Edward says “my mother Nora” on his 1987 tape, and the 1910 census lists him in their household.',
            sure: 'high',
            source: 'Edward’s tape, 4:20; 1910 census',
          },
          {
            title: 'Ellen Hart is a sister of Nora',
            reason: 'Two sisters are named together in the family Bible list.',
            sure: 'medium',
            source: 'Family Bible list',
          },
          {
            title: 'Margaret is a daughter of James and Nora',
            reason: 'Named in the 1920 household; the tape names her as Edward’s sister.',
            sure: 'high',
            source: '1920 census; Edward’s tape',
          },
        ],
      },
    ],
  },
  {
    no: 81,
    name: 'Family tree',
    shows: 'A small family tree drawn from the records. Living people are shown only as “Living”.',
    ai: false,
    blocks: [
      {
        kind: 'tree',
        heading: 'The Walsh family (sample)',
        label:
          'Sample tree: James and Nora Walsh at the top, their children Edward, Margaret and Rose below, and two living people shown only as Living.',
        people: [
          {
            id: 'james',
            label: 'James Walsh 1878 to 1951',
            x: 28,
            y: 12,
          },
          {
            id: 'nora',
            label: 'Nora Walsh 1880 to 1960',
            x: 72,
            y: 12,
          },
          {
            id: 'edward',
            label: 'Edward 1909 to 1999',
            x: 18,
            y: 50,
          },
          {
            id: 'margaret',
            label: 'Margaret 1913 to 2004',
            x: 50,
            y: 50,
          },
          {
            id: 'rose',
            label: 'Rose 1915 to 1998',
            x: 82,
            y: 50,
          },
          {
            id: 'l1',
            label: 'Living person',
            x: 12,
            y: 88,
          },
          {
            id: 'l2',
            label: 'Living person',
            x: 38,
            y: 88,
          },
        ],
        links: [
          {
            from: 'james',
            to: 'edward',
          },
          {
            from: 'james',
            to: 'margaret',
          },
          {
            from: 'james',
            to: 'rose',
          },
          {
            from: 'nora',
            to: 'edward',
          },
          {
            from: 'nora',
            to: 'margaret',
          },
          {
            from: 'nora',
            to: 'rose',
          },
          {
            from: 'edward',
            to: 'l1',
          },
          {
            from: 'edward',
            to: 'l2',
          },
        ],
        note: 'Sample tree. Drawn from made-up records; no living person is named.',
      },
    ],
  },
  {
    no: 82,
    name: 'Voice to tree',
    shows: 'Talk about your family. The tree fills itself in as you speak.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'elder',
        summary: 'Heard “my mother was Anne”: a suggested person and link, waiting for your yes.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Say your own name',
            state: 'next',
          },
          {
            text: 'Say your parents’ names',
            state: 'next',
          },
          {
            text: 'Say where they were born',
            state: 'next',
          },
          {
            text: 'Check each suggestion before it joins the tree',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 83,
    name: 'Tree from records',
    shows: 'People found in records are suggested as new branches.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        heading: 'Suggested new branches',
        items: [
          {
            title: 'Add Bridget as daughter of Thomas',
            reason: 'Named on the census page.',
            sure: 'medium',
            source: 'Census line 5',
            picture: 'census',
          },
          {
            title: 'Add Mrs. Hale as a contact',
            reason: 'Named in a letter.',
            sure: 'medium',
            source: 'Postcard',
            picture: 'postcard',
          },
        ],
      },
    ],
  },
  {
    no: 84,
    name: 'Voice finder',
    shows: 'Recognises the same voice across tapes, with permission.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 152,
        seed: 84,
        marks: [
          {
            at: 15,
            label: 'Tape 1: The sample voice',
          },
          {
            at: 122,
            label: 'Tape 3: Possibly the same voice',
          },
          {
            at: 44,
            label: 'Tape 4: Not sure',
          },
        ],
      },
      {
        kind: 'text',
        summary: '2 sample tapes may have the same voice. Only with that person’s permission.',
      },
    ],
  },
  {
    no: 85,
    name: 'Duplicate finder',
    shows: 'Possible duplicates among people and scans, each with the reason it was noticed.',
    ai: false,
    blocks: [
      {
        kind: 'suggestions',
        heading: 'Possible duplicates',
        items: [
          {
            title: '“Nora Hart” and “Eleanor Hart” may be one person',
            reason: 'Same birth year, and both are named as the sister of Ellen.',
            sure: 'medium',
            source: '1899 passenger list; family Bible list',
          },
          {
            title: '“J. Walsh” and “James Walsh” on the 1910 census may be one person',
            reason: 'Same address on Dodier Street and the same age within a year.',
            sure: 'high',
            source: '1910 census',
          },
          {
            title: 'Two scans of the wedding portrait look the same',
            reason: 'The pictures match except for the crop. Keep the larger one; the other stays as a copy.',
            sure: 'high',
            picture: 'wedding',
          },
        ],
      },
    ],
  },
  {
    no: 86,
    name: 'Memory vs records',
    shows: 'Checks what was said on tape against your records.',
    ai: true,
    blocks: [
      {
        kind: 'conflict',
        question: 'Memory against the records',
        rows: [
          {
            source: 'Tape 3, 2:10',
            says: '“He went to Boston in the spring of 1902.”',
            value: 'On the tape',
          },
          {
            source: 'Passenger list (example)',
            says: 'Sailed 14 October 1903.',
            value: 'In the records',
          },
        ],
        assessment: {
          lean: 'Not decided',
          how: 'Suggestion only',
          why: 'The sample puts the two side by side. A person decides which to follow.',
        },
        choices: ['Memory is close enough', 'Follow the record'],
      },
    ],
  },
  {
    no: 87,
    name: 'Census to tree',
    shows: 'A page of people created in one click, each linked to the page.',
    ai: true,
    blocks: [
      {
        kind: 'table',
        picture: 'census',
        columns: ['Name', 'Relation', 'Age', 'Born'],
        rows: [
          ['Thomas Example', 'Head', '41', 'Cork'],
          ['Mary Example', 'Wife', '38', 'Clare'],
          ['Ellen Example', 'Daughter', '14', 'Cork'],
          ['Patrick Example', 'Son', '11', 'Boston'],
          ['Bridget Example', 'Daughter', '6', 'Boston'],
        ],
        caption: 'Read from the sample census page.',
      },
      {
        kind: 'suggestions',
        heading: 'Suggested for the tree',
        items: [
          {
            title: 'Add Thomas Example as head',
            reason: 'Named on the census page, line 1. Age 41, born Cork.',
            sure: 'high',
            source: 'Census line 1',
          },
          {
            title: 'Add Mary Example as wife',
            reason: 'Named on the census page, line 2. Age 38, born Clare.',
            sure: 'high',
            source: 'Census line 2',
          },
          {
            title: 'Add Ellen Example as daughter',
            reason: 'Named on the census page, line 3. Age 14, born Cork.',
            sure: 'high',
            source: 'Census line 3',
          },
          {
            title: 'Add Patrick Example as son',
            reason: 'Named on the census page, line 4. Age 11, born Boston.',
            sure: 'medium',
            source: 'Census line 4',
          },
          {
            title: 'Add Bridget Example as daughter',
            reason: 'Named on the census page, line 5. Age 6, born Boston.',
            sure: 'medium',
            source: 'Census line 5',
          },
        ],
      },
    ],
  },
  {
    no: 88,
    name: 'Conflict board',
    shows: 'Five sources disagree on Nora’s birth year; each is weighed and a likely year is suggested for you to decide.',
    ai: true,
    blocks: [
      {
        kind: 'conflict',
        question: 'When was Nora Hart born?',
        rows: [
          {
            source: 'Edward’s tape, 1987 (4:20)',
            says: '“Nineteen years old” in 1899',
            value: '1880',
            weight: 'stronger',
          },
          {
            source: 'Passenger list, 1899',
            says: 'Age 19',
            value: '1880',
            weight: 'stronger',
          },
          {
            source: '1900 census',
            says: 'Born March 1880',
            value: '1880',
            weight: 'stronger',
          },
          {
            source: 'Death certificate, 1960',
            says: 'Born 1879, informant: Edward',
            value: '1879',
            weight: 'weaker',
          },
          {
            source: 'Headstone',
            says: '1881 to 1960',
            value: '1881',
            weight: 'weaker',
          },
        ],
        assessment: {
          lean: 'Born 1880',
          how: '3 of 5 sources',
          why: 'The three earliest records, made closest to the events, all point to 1880. The death certificate was given by her son 60 years later, and the headstone was carved after her death, so both are weaker evidence for her birth year.',
        },
        choices: ['Accept 1880', 'Keep both, undecided', 'Write this up as a proof report'],
      },
    ],
  },
  {
    no: 89,
    name: 'Proof report',
    shows: 'A short proof report for Nora’s birth year: the question, the conclusion, the evidence and the sources.',
    ai: true,
    blocks: [
      {
        kind: 'report',
        heading: 'Proof report: Nora Hart’s birth year',
        sections: [
          {
            heading: 'Question',
            body: 'In what year was Nora Hart, later Nora Walsh of St. Louis, born?',
          },
          {
            heading: 'Conclusion',
            body: 'Nora Hart was born in 1880, probably in March, in or near Eastbourne, England.',
          },
          {
            heading: 'Evidence',
            body: 'Her son Edward recalled on tape that she crossed the Atlantic “nineteen years old” in 1899. The 1899 passenger list gives her age as 19. The 1900 census records her birth as March 1880.',
            cites: ['1', '2', '3'],
          },
          {
            heading: 'Conflicts and how they are resolved',
            body: 'Her death certificate gives 1879; the informant was her son, giving the information decades later. Her headstone gives 1881 and was carved after her death. Both are later, derivative sources, so they carry less weight than the three records made in her lifetime.',
            cites: ['4', '5'],
          },
        ],
        sources: [
          '1. Edward Walsh, oral history, cassette, 1987, at 4:20.',
          '2. Passenger list, New York, 1899 (sample record).',
          '3. 1900 U.S. census, St. Louis (sample record).',
          '4. Death certificate, 1960 (sample record).',
          '5. Headstone, St. Louis (sample record).',
        ],
      },
    ],
  },
  {
    no: 90,
    name: 'DNA bridge',
    shows: 'A DNA match list with initials only, grouped by what the documents say. Leads, never proof.',
    ai: true,
    blocks: [
      {
        kind: 'table',
        heading: 'DNA match list (sample, imported as a file)',
        columns: ['Match', 'Shared DNA', 'From'],
        rows: [
          ['M.D.', '212 cM', 'Company export A'],
          ['K.H.', '180 cM', 'Company export B'],
          ['J.O.', '96 cM', 'Company export A'],
          ['P.W.', '88 cM', 'Company export C'],
          ['S.B.', '41 cM', 'Company export B'],
          ['R.L.', '22 cM', 'Company export A'],
        ],
        caption: 'Initials only. Match lists stay private to the family space.',
      },
      {
        kind: 'suggestions',
        heading: 'What the documents say',
        items: [
          {
            title: 'Hart cluster: 3 matches',
            reason: 'M.D., K.H. and S.B. fit Mary Hart’s line, Nora’s cousin on the 1899 passenger list.',
            sure: 'medium',
            source: 'Passenger list, 1899',
          },
          {
            title: 'Walsh cluster: 2 matches',
            reason: 'J.O. and P.W. fit James Walsh’s Donegal family. Next: the 1901 Irish census.',
            sure: 'medium',
          },
          {
            title: 'Unplaced: 1 match',
            reason: 'R.L. is too distant to place yet.',
            sure: 'low',
          },
        ],
      },
    ],
  },
  {
    no: 91,
    name: 'Family resemblance hint',
    shows: 'Suggests which branch an unknown face may belong to. Hint only.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'mother',
        items: [
          {
            title: 'May belong to the mother’s side',
            reason: 'A hint from resemblance, never proof',
            sure: 'medium',
          },
          {
            title: 'May belong to another branch',
            reason: 'Low sureness',
            sure: 'medium',
          },
          {
            title: 'Cannot tell',
            reason: 'Photo too small or turned away',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 92,
    name: 'Who’s missing',
    shows: 'Spots family members who aren’t in a group photo.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'picnic1946',
        items: [
          {
            title: 'A sample uncle is not in the picture',
            reason: 'Listed in the family of that year',
            sure: 'medium',
          },
          {
            title: 'A baby born that spring is not seen',
            reason: 'May be held, or at home',
            sure: 'medium',
          },
          {
            title: 'One person has no name yet',
            reason: 'Ask a relative',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 93,
    name: 'Photo to record link',
    shows: 'Photos linked to the records of the same event.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        heading: 'Photos linked to records',
        items: [
          {
            title: 'Wedding portrait ↔ marriage entry',
            reason: 'Same year, same two names.',
            sure: 'medium',
            source: 'Register 1903 (example)',
            picture: 'wedding',
          },
          {
            title: 'Doorway photo ↔ census household',
            reason: 'Same townland.',
            sure: 'medium',
            source: 'Census line 1',
            picture: 'gweedore',
          },
        ],
      },
    ],
  },
  {
    no: 94,
    name: 'Photo to tape link',
    shows: 'A photo plays the moment a tape talks about it.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 331,
        seed: 94,
        marks: [
          {
            at: 190,
            label: '“That was the front room”',
          },
          {
            at: 222,
            label: '“Your aunt is on the left”',
          },
          {
            at: 301,
            label: 'The same room again',
          },
        ],
      },
      {
        kind: 'text',
        summary: 'Sample: the tape starts where this photo is talked about.',
      },
    ],
  },
  {
    no: 95,
    name: 'Same-day grouping',
    shows: 'Photos from the same day or event grouped together.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'picnic1946',
        items: [
          {
            title: '6 photos from one outing',
            reason: 'Same clothes and same light',
            sure: 'medium',
          },
          {
            title: '3 photos from a wedding day',
            reason: 'Same venue behind',
            sure: 'medium',
          },
          {
            title: '2 not sure',
            reason: 'Left ungrouped',
            sure: 'medium',
          },
        ],
      },
    ],
  },
];
