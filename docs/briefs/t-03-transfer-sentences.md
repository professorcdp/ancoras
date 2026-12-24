# Brief t-03: the 109 Transfer sentences (#13)

**Stage:** side track of Stage 2 (decision 0022, section 6; issue #13), third of three slices
**Status:** merged
**Branch:** slice/t-03-transfer-sentences

## Goal
Each of the 109 forms that has only a bare prompt in Transfer gets one fill-in sentence, added
to `anchors.json` as unchecked, so it appears on the review page and stays hidden in the app
until the native reviewer has answered it.

## Facts
- Static page, plain JavaScript modules, no build step, no dependencies. Tests: `node --test`.
  American English in English glosses, comments and docs.
- `anchors.json` holds 150 anchors; each has `targets: [{verb, tense, person, form}]` and a
  `transfer` list, all empty today. A "cell" is verb + tense + person. SPEC.md §4 on `transfer`:
  > Extra gap-fill sentences for step 5 (empty until #13). An entry is a string or
  > `{pt, en}`; an entry marked `needs_native_check: true` is never shown to learners
  > (decision 0022).
- 109 of the 142 cells are targeted by exactly one anchor. For those the Transfer step has only
  the bare prompt. `pickTransfer(cell, meet)` in `js/session.js` returns
  `{ source: 'anchor' | 'transfer' | 'bare', … }`: another anchor of the cell first, then a
  checked `transfer` entry containing the cell's form as a whole word, then bare. `buildCells`
  and `pickMeetAnchor` in the same file give the cells and the Meet anchor.
- The file is written as `JSON.stringify(data, null, 1)` with no newline at the end
  (`review-import.mjs` writes it that way). Keep that, so the change shows only added lines.
- Jim read the drafts below on 2026-12-24 and said they are fine as they are. The native
  reviewer has not seen them: every new entry is `needs_native_check: true`. Later the import
  will set flags to `false` and may reword sentences, so **no test may pin a sentence's wording
  or its flag**; tests check the shape and that every cell has a sentence to offer.

### What to build
Add each sentence in the table below to `anchors.json`, as an entry
`{ "pt": <Portuguese>, "en": <English>, "needs_native_check": true }` (those three keys, in that
order; the table's `**` marks are not part of the text) at the end of the `transfer` list of the
one anchor that targets that cell. Three anchors target two such cells and get two entries, in
the table's order. Nothing else in the file changes: no anchor's own fields, no order, no
formatting. Do it with a throwaway script rather than by hand, and do not leave the script in
the project.

## Files it may touch
### Tests (test-writer)
- test/transfer-sentences.test.mjs (new)
### Code (builder)
- anchors.json
### Read only (for reference)
- js/session.js, js/validate.js, test/american-english.test.mjs, review/review-core.js

## Out of scope
- Any change to code in js/ or review/, to SPEC.md, or to an existing test.
- Rewording a draft, or adding sentences for cells that already have two anchors.
- Clearing any `needs_native_check` flag: only the reviewer's answers do that.

## How it will be judged
1. Tested: in the real anchors.json every `transfer` entry is an object with a non-blank string
   `pt`, a non-blank string `en` and a boolean `needs_native_check`, and no two entries in the
   file have the same `pt`.
2. Tested: every cell has a sentence to offer once checked: with every `transfer` flag set to
   `false` on a copy of the data, `pickTransfer` returns something other than `{ source:
   'bare' }` for every one of the 142 cells, and for each cell that has a single anchor it
   returns `source: 'transfer'` with a `pt` that contains the cell's form exactly once as a
   whole word.
3. Tested: on the data as it is, `pickTransfer` never returns an entry whose flag is not
   `false`.
4. `node validate.mjs` is OK, and `node --test` passes in full, including the existing
   American English test (it reads every `en` in `transfer`).
5. By reading the change: exactly 109 entries are added, each with `needs_native_check: true`
   and the keys `pt`, `en`, `needs_native_check` in that order; their text equals the table
   below, in the right anchor and order; the diff of anchors.json has added lines only, apart
   from each `"transfer": []` line that becomes a list.
6. Only the files listed above are changed, and no script is left in the project.

## Done or checked by the lead
- **By script:** the 109 entries in anchors.json equal the lead's draft list exactly (cell,
  Portuguese, English), and everything else in the file is unchanged.
- **In the browser, before merging:** the review page on this branch opens on CHECK only with
  109 cards; the app's Transfer step still shows the bare prompt for a few of these forms.
- **After pushing:** the live site serves the new anchors.json, and the live review page shows
  the 109 cards. Then Jim gets the link to send to the reviewer.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## The sentences (read and approved by Jim, 2026-12-24)
One sentence per form, in the order to add them. The form is in **bold**.

### vir (to come)

| Form | Portuguese | English |
|---|---|---|
| nós · present | Nós **vimos** sempre de comboio. | We always come by train. |
| tu · PPS | **Vieste** de carro ou de metro? | Did you come by car or by metro? |

### ver (to see)

| Form | Portuguese | English |
|---|---|---|
| tu · present | Tu **vês** bem sem óculos? | Can you see well without glasses? |
| nós · present | **Vemos** o telejornal todas as noites. | We watch the news every night. |
| tu · PPS | **Viste** o jogo ontem à noite? | Did you watch the game last night? |

### ir (to go)

| Form | Portuguese | English |
|---|---|---|
| eu · present | Amanhã **vou** ao médico. | I'm going to the doctor tomorrow. |
| tu · present | **Vais** de férias em agosto? | Are you going on vacation in August? |
| ele · present | Ela **vai** para o trabalho de bicicleta. | She goes to work by bike. |
| nós · present | **Vamos** à praia todos os verões. | We go to the beach every summer. |
| eles · present | Eles **vão** ao cinema ao sábado. | They go to the movies on Saturdays. |
| eu · PPS | Ontem **fui** ao mercado. | Yesterday I went to the market. |
| tu · PPS | **Foste** à reunião ontem? | Did you go to the meeting yesterday? |
| ele · PPS | Ela **foi** a Lisboa de comboio. | She went to Lisbon by train. |
| nós · PPS | **Fomos** ao cinema no sábado. | We went to the movies on Saturday. |
| eles · PPS | Eles **foram** para casa cedo. | They went home early. |

### ser (to be (permanent))

| Form | Portuguese | English |
|---|---|---|
| eu · present | Eu **sou** o irmão mais velho. | I'm the oldest brother. |
| tu · present | **És** sempre o primeiro a chegar. | You're always the first to arrive. |
| ele · present | A minha irmã **é** médica. | My sister is a doctor. |
| nós · present | **Somos** cinco lá em casa. | There are five of us at home. |
| eles · present | Os meus pais **são** do Norte. | My parents are from the North. |
| tu · PPS | **Foste** muito corajoso. | You were very brave. |
| nós · PPS | **Fomos** colegas na universidade. | We were classmates in college. |
| eles · PPS | As férias **foram** ótimas. | The vacation was great. |

### ter (to have)

| Form | Portuguese | English |
|---|---|---|
| eu · present | **Tenho** dois irmãos. | I have two brothers. |
| tu · present | **Tens** tempo para um café? | Do you have time for a coffee? |
| ele · present | Ela **tem** um cão muito grande. | She has a very big dog. |
| nós · present | **Temos** uma reunião às dez. | We have a meeting at ten. |
| eles · present | Os meus pais **têm** uma casa no campo. | My parents have a house in the country. |
| eu · PPS | Ontem **tive** muito trabalho. | I had a lot of work yesterday. |
| tu · PPS | **Tiveste** medo? | Were you scared? |
| nós · PPS | **Tivemos** uma semana difícil. | We had a hard week. |
| eles · PPS | Eles **tiveram** de esperar uma hora. | They had to wait an hour. |

### estar (to be (state/location))

| Form | Portuguese | English |
|---|---|---|
| eu · present | Hoje **estou** muito cansado. | I'm very tired today. |
| tu · present | **Estás** em casa? | Are you home? |
| ele · present | O café **está** frio. | The coffee is cold. |
| nós · present | **Estamos** à tua espera. | We're waiting for you. |
| eles · present | As chaves **estão** na cozinha. | The keys are in the kitchen. |
| eu · PPS | **Estive** no Algarve no verão passado. | I was in the Algarve last summer. |
| tu · PPS | Já **estiveste** em Coimbra? | Have you ever been to Coimbra? |
| nós · PPS | **Estivemos** à espera duas horas. | We waited for two hours. |
| eles · PPS | Eles **estiveram** de férias em julho. | They were on vacation in July. |

### pôr (to put)

| Form | Portuguese | English |
|---|---|---|
| eu · present | **Ponho** sempre açúcar no café. | I always put sugar in my coffee. |
| tu · present | **Pões** sal na sopa? | Do you put salt in the soup? |
| ele · present | Ela **põe** o despertador para as sete. | She sets the alarm for seven. |
| nós · present | No inverno **pomos** mais um cobertor na cama. | In winter we put another blanket on the bed. |
| eles · present | Eles **põem** a música muito alta. | They play the music very loud. |
| tu · PPS | **Puseste** o lixo lá fora? | Did you put the trash out? |

### poder (to be able to)

| Form | Portuguese | English |
|---|---|---|
| eu · present | **Posso** abrir a janela? | Can I open the window? |
| tu · present | **Podes** ajudar-me com isto? | Can you help me with this? |
| ele · present | Ela **pode** vir connosco. | She can come with us. |
| nós · present | **Podemos** pagar com cartão? | Can we pay by card? |
| eles · present | Vocês **podem** ficar cá em casa. | You guys can stay at our place. |
| tu · PPS | **Pudeste** falar com ele? | Were you able to talk to him? |

### fazer (to do, make)

| Form | Portuguese | English |
|---|---|---|
| eu · present | **Faço** o jantar todas as noites. | I make dinner every night. |
| tu · present | O que **fazes** ao fim de semana? | What do you do on the weekend? |
| ele · present | A minha mãe **faz** um bolo ótimo. | My mother makes a great cake. |
| nós · present | **Fazemos** compras ao sábado de manhã. | We go shopping on Saturday mornings. |
| eles · present | O que é que eles **fazem** ao domingo? | What do they do on Sundays? |
| tu · PPS | O que **fizeste** no fim de semana? | What did you do over the weekend? |

### dizer (to say, tell)

| Form | Portuguese | English |
|---|---|---|
| eu · present | **Digo**-te amanhã. | I'll tell you tomorrow. |
| tu · present | Porque é que não **dizes** a verdade? | Why don't you tell the truth? |
| ele · present | Ela **diz** que não tem tempo. | She says she doesn't have time. |
| nós · present | **Dizemos** sempre «bom dia» ao vizinho. | We always say "good morning" to the neighbor. |
| eles · present | Os médicos **dizem** que faz bem andar a pé. | Doctors say walking is good for you. |
| tu · PPS | **Disseste**-lhe a verdade? | Did you tell him the truth? |
| ele · PPS | Ela **disse** que estava cansada. | She said she was tired. |
| nós · PPS | Não **dissemos** nada a ninguém. | We didn't tell anyone anything. |
| eles · PPS | O que é que eles **disseram**? | What did they say? |

### querer (to want)

| Form | Portuguese | English |
|---|---|---|
| eu · present | **Quero** aprender português. | I want to learn Portuguese. |
| tu · present | **Queres** vir connosco? | Do you want to come with us? |
| ele · present | Ela **quer** mudar de emprego. | She wants to change jobs. |
| nós · present | **Queremos** comprar uma casa. | We want to buy a house. |
| eles · present | Os miúdos **querem** um gelado. | The kids want an ice cream. |
| eu · PPS | Nunca **quis** morar numa cidade grande. | I never wanted to live in a big city. |
| tu · PPS | Porque é que não **quiseste** ir? | Why didn't you want to go? |
| ele · PPS | Ela não **quis** sobremesa. | She didn't want dessert. |
| nós · PPS | **Quisemos** fazer-te uma surpresa. | We wanted to surprise you. |
| eles · PPS | Eles **quiseram** pagar o jantar. | They wanted to pay for dinner. |

### saber (to know; (PPS) to find out)

| Form | Portuguese | English |
|---|---|---|
| eu · present | Não **sei** onde ele mora. | I don't know where he lives. |
| tu · present | **Sabes** cozinhar? | Can you cook? |
| ele · present | Ela **sabe** falar três línguas. | She can speak three languages. |
| nós · present | **Sabemos** que é difícil. | We know it's hard. |
| eles · present | Vocês **sabem** onde fica a estação? | Do you guys know where the station is? |
| eu · PPS | **Soube** da notícia pela rádio. | I heard the news on the radio. |
| tu · PPS | **Soubeste** do que aconteceu? | Did you hear about what happened? |
| ele · PPS | Ele só **soube** da festa no dia seguinte. | He only found out about the party the next day. |
| nós · PPS | **Soubemos** a novidade ontem à noite. | We heard the news last night. |
| eles · PPS | Como é que eles **souberam**? | How did they find out? |

### trazer (to bring)

| Form | Portuguese | English |
|---|---|---|
| tu · present | **Trazes**-me um copo de água? | Will you bring me a glass of water? |
| ele · present | O carteiro **traz** o correio de manhã. | The mail carrier brings the mail in the morning. |
| nós · present | **Trazemos** sempre pão fresco da padaria. | We always bring fresh bread from the bakery. |
| eles · present | Os avós **trazem** sempre prendas. | The grandparents always bring presents. |
| eu · PPS | Eu **trouxe** um bolo para a sobremesa. | I brought a cake for dessert. |
| tu · PPS | **Trouxeste** o teu passaporte? | Did you bring your passport? |
| ele · PPS | Ela **trouxe** flores para a mãe. | She brought flowers for her mother. |
| nós · PPS | **Trouxemos** os miúdos connosco. | We brought the kids with us. |
| eles · PPS | Eles **trouxeram** uma garrafa de vinho. | They brought a bottle of wine. |

### dar (to give)

| Form | Portuguese | English |
|---|---|---|
| eu · present | **Dou** aulas de inglês. | I teach English. |
| tu · present | **Dás**-me o teu número de telefone? | Will you give me your phone number? |
| ele · present | Esta janela **dá** para o jardim. | This window looks onto the garden. |
| nós · present | **Damos** uma festa no sábado. | We're throwing a party on Saturday. |
| eles · present | Eles **dão** comida aos gatos da rua. | They feed the street cats. |
| eu · PPS | **Dei** o livro ao meu irmão. | I gave the book to my brother. |
| tu · PPS | **Deste** comida ao gato? | Did you feed the cat? |
| ele · PPS | Ela **deu**-me uma boa ideia. | She gave me a good idea. |
| nós · PPS | **Demos** um presente à professora. | We gave the teacher a present. |
| eles · PPS | Eles **deram**-nos boleia até casa. | They gave us a ride home. |

### haver (there is/are (impersonal))

| Form | Portuguese | English |
|---|---|---|
| ele · present | **Há** um café aqui perto? | Is there a café near here? |
| ele · PPS | Ontem **houve** greve dos comboios. | There was a train strike yesterday. |

## Checked so far by the lead
By script, 2026-12-24: 109 sentences, one for each form that has a single anchor; each contains
its form exactly once as a whole word (the app's own rule); none repeats an existing anchor.
Not checked: whether a native speaker would say them. That is the reviewer's job.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** 7f28f9c (main, 2026-12-24)
- **Tests commit:** 4b2302d. The test-writer added 6 tests in the new
  test/transfer-sentences.test.mjs. Lead ran `node --test`: 488 tests, 484 pass, 4 fail, all
  new: no Transfer entries yet (two tests), cells left with only the bare prompt, and
  "vir.pres.nós: source is bare". The other 2 new tests pass already as guards (the file has
  its 142 cells; no unchecked entry is offered). No sentence's wording or flag is pinned.
- **Code commit:** b3de9da. The builder changed anchors.json only (757 lines added; the only
  lines removed are 106 empty `"transfer": []` lines), using a throwaway script kept outside
  the project. Lead ran `node --test`: 488 tests, 488 pass, 0 fail; `node validate.mjs`:
  "anchors.json OK: 15 verbs, 150 anchors, 142 cells covered". Test files unchanged since the
  tests commit.
- **Reviewer verdict:** PASS, round 1, no blocking items; all 6 judging points met. The reviewer
  ran `node --test` (488/488) and `node validate.mjs` (OK), and compared the brief's table with
  anchors.json by its own script: 109 entries added, text, anchor and order as in the table,
  nothing else changed. Other findings: (1) DECISIONS-FOR-JIM.md changed in the start commit;
  that was the lead recording Jim's go-ahead, not a helper. (2) Two of the new tests check
  "more than 100 cells" and "at least one single-anchor cell" rather than exact counts
  (chore, later).
- **Checked by the lead, not the reviewer:** passed, 2026-12-24.
  - *By script:* 109 entries, each with the keys pt, en, needs_native_check (true); the same
    cell, Portuguese and English as the list Jim approved; order inside the three anchors that
    hold two (estar-pps-tu-1, trazer-pres-nós-1, trazer-pps-tu-1) as listed; with the
    `transfer` lists emptied the file equals the one at 7f28f9c.
  - *Browser, this branch, 412×915:* the review page opens on "CHECK only" with 109 of 259
    cards, "0 of 109 marked CHECK answered (0 of 259 in all)". In the app, a Transfer-only
    session of dar and querer · present · eu, tu, ele showed the bare prompt for all six.
  - *After pushing:* see the runlog entry for the merge.
- **Issues opened:** #73 (chore, later): exact cell counts in the new tests.
- **Merged as:** 564c3fc (2026-12-24)
