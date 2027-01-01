# Morphical

> 🇬🇧 Repozitář (spec, dokumentace, changelog) je v angličtině. Tento soubor je český překlad
> [`README.md`](README.md).

**Zdroj pravdy pro AI agenty, kteří staví komponenty uživatelského rozhraní.** Připojíš svého agenta (Claude Code
nebo jakýkoli nástroj, který umí spouštět příkazy) k Morphicalu a on postaví knihovnu komponent podle popisu nezávislého
na platformě, místo aby hádal: co každá komponenta je, jaké má props, stavy a přístupnost, jak vypadá v tokenech, jak se
musí chovat a co se nesmí změnit. Agent komponenty vygeneruje ve tvém stacku (web, iOS, Android, Figma nebo cokoli
jiného) a sada conformance testů ověří, že odpovídají.

Do prosince 2026 se Morphical jmenoval **Morfical**; web se přestěhoval z morfical.com na
[morphical.io](https://morphical.io).

Morphical je open source **AI UI specification** (specifikace UI pro AI), ne knihovna komponent
([co to znamená](https://morphical.io/docs/concepts/ai-ui-specification/), anglicky). Dodává **kontext**, kterého se
agent drží, a CLI, které ho přenese do projektu ([instalace](docs/cli.md)):

- **manifesty:** YAML spec komponent a chování (anatomie, props, stavy, a11y, závislosti, testovací scénáře);
- **tokeny:** seed značky a recepty, ze kterých vznikne paleta, typografie, mezery a další hodnoty pro světlý,
  tmavý a vysoce kontrastní režim (s kontrolou kontrastu WCAG);
- **kontrakty a conformance kit:** typy props a stavů pro cílovou platformu a scénáře přeložené do jejích testů;
- **profily platforem:** co platforma umí (klávesnice, ukazatel, čtečka) a jak se na ni překládají role a stavy.

Manifesty putují s vygenerovanými komponentami. Každý projekt má vlastní kopii, vyvíjí ji spolu se svými komponentami
a je pro jeho AI nástroje zdrojem pravdy. Morphical je výchozí katalog, ne závislost.

Web a dokumentace (anglicky): [morphical.io](https://morphical.io) (stránka pro každou komponentu a chování,
[přehled knihovny](https://morphical.io/docs/library/) a [slovník pojmů](https://morphical.io/docs/glossary/)).

## Jak to funguje

```
ukázka UI (obrázek) ─▶ seed + tokeny značky ─┬─▶ [volitelně] knihovna ve Figmě ─▶ layouty, obrazovky
                                             │          │ vzhled                  ▲ úpravy zpět (review diff)
manifesty Morphicalu ─────────────────────────┴─▶ komponenty v kódu projektu (web, iOS, Android, …)
                                                 funkce, props, stavy, a11y z manifestů
```

1. **Značka:** z ukázky UI nebo z existující značky vznikne `seed.yaml` (barvy, písmo, tvar, hustota, pohyb).
   Z něj se odvodí tokeny pro všechny režimy.
2. **Generování:** šablony Morphicalu deterministicky vyrobí tokeny, kontrakty a testy pro cílovou platformu.
   Logiku komponent napíše LLM projektu podle spec a kontraktu.
3. **Ověření:** conformance testy ze scénářů ve spec ověří chování, přístupnost i navázání na tokeny.
   Komponenta je hotová, když projde.
4. **Mantinely:** manifest říká i to, co se nesmí změnit: `invariants` ověřené scénáři, zákazy `mustNot`,
   zdůvodnění `rationale` a pravidla změn (`fixed`, `extendable`, `overridable`). Vygenerovaný kód je výstup buildu:
   hlavička a lockfile nesou otisk manifestu, ze kterého vznikl, i otisk zkontrolovaného souboru, a `verify` selže
   při jakékoli ruční úpravě. Přegenerují se jen komponenty, kterým se změnil manifest nebo rozhraní závislosti.
5. **Figma (volitelně):** ze stejného kontextu vznikne knihovna komponent ve Figmě. Designér z ní skládá layouty,
   vizuální úpravy se vracejí zpět jako review diff tokenů. Bez Figmy celý tok funguje taky.

Ukázka manifestu (zkráceně, [`core/components/ACT-01.button.yaml`](core/components/ACT-01.button.yaml);
ve spec jsou texty anglicky, tady přeložené):

```yaml
id: ACT-01
name: Button
summary: Spouští akci. Varianty podle záměru, důrazu a velikosti, stav načítání a volitelné ikony.
dependsOn: [PRI-12, PRI-15, FBK-08, FND-01, …]
anatomy:
  root: { role: control, composes: PRI-12 }
  spinner: { role: indicator, composes: FBK-08, a11yHidden: true }
invariants:
  - id: blocked-when-unavailable
    rule: onPress se nikdy nevyvolá, když je tlačítko vypnuté nebo načítá.
mustNot:
  - Nepoužívat při načítání nativní vypnutý stav platformy, ztrácí fokus.
conformance:
  - id: loading-keeps-focus
    covers: [loading-keeps-focus, blocked-when-unavailable]
    steps:
      - { do: setProps, props: { loading: true } }
      - { expect: focused }
      - { do: keyDown, key: Enter }
      - { expect: event, name: onPress, times: 0 }
```

Ve spec nejsou konkrétní čísla ani barvy, jen odkazy na tokeny (`"{color.intent.primary.solid.bg}"`). Přístupnost
se popisuje abstraktním slovníkem (role `button`, stav `expanded`), na web, iOS nebo Android ho překládá profil
platformy.

## Stav

- **MVP (57 položek katalogu):** spec mají všechny a prochází conformance testy bez dluhu. Fáze 1 a 2 jsou hotové, běží fáze 3:
  **245 komponent** na aktivních targetech. SwiftUI a Compose jsou od 14. 12. 2026 pozastavené (komponenty si nechávají
  a dohoní se na konci katalogu):

  | Target | Testy | Komponenty, scénáře |
  |---|---|---|
  | React (web) | Vitest v Chromiu | 245, 1747/1747 |
  | Angular 22 (web) | Vitest v Chromiu (unit-test builder Angularu) | 245, 1747/1747 |
  | React Native (iOS, Android) | Jest, React Native Testing Library | 245, 1011 plně, 123 částečně, 18 N/A, 591 netestovatelných bez zařízení |
  | SwiftUI (iOS 18+), pozastaveno | XCUITest na simulátoru | 38, 94 plně, 13 částečně, zbytek N/A podle profilu iOS |
  | Compose (Android), pozastaveno | Robolectric na JVM | 39, 169 plně, 15 částečně, 2 N/A |
  | Figma | kontrola scénářů vzhledu | 211 komponent (všechny s vlastním vzhledem), 231/234, 3 přeskočené |

- Celý katalog (325 položek ve fázích MVP až 3) je v [`CATALOG.md`](CATALOG.md).
- Referenční implementace v `packages/` dokazují, že kontext stačí. Nevydávají se.

## Struktura repozitáře

| Cesta | Obsah |
|---|---|
| `core/schema/` | JSON Schema pro komponenty, chování, seed a profily platforem |
| `core/components/` | spec komponent (`<ID>.<název>.yaml`) |
| `core/behaviors/` | headless chování (interakce, fokus, kolekce, presence, …) |
| `core/platforms/` | profily platforem (schopnosti, překlad rolí a stavů) |
| `core/tokens/recipes.yaml` | recepty odvození tokenů ze seedu |
| `brand/seed.yaml` | vstup značky |
| `tools/` | validátor, odvození tokenů, generátor targetů, spouštěče testů |
| `packages/react`, `packages/angular`, `packages/swiftui`, `packages/compose`, `packages/react-native` | referenční implementace a harnessy testů |
| `docs/` | dokumentace (viz níže) |

## Začínáme

Potřebuješ Node.js 20+. Pro jednotlivé targety navíc: Chromium přes Playwright (React, Angular), Xcode s iOS simulátorem
(SwiftUI), JDK 17 a Android SDK s `platforms;android-37.1` (Compose).

```bash
npm install
npm run check          # validace spec, odvození tokenů, generování targetů, kontrola orazítkovaného kódu (před každým commitem)
```

| Příkaz | Co dělá |
|---|---|
| `npm run validate` | validace spec: schéma, reference, závislosti, cykly |
| `npm run tokens` | odvození tokenů ze seedu a kontrola kontrastu WCAG |
| `npm run generate` | tokeny, kontrakty a testy pro targety; hlásí zastaralé implementace |
| `npm run stamp` / `npm run verify` | zapíše otisk vstupů a výstupu do hlaviček souborů od LLM a do `morphical.lock.json` / selže při ruční úpravě, chybějícím razítku nebo zastaralém kódu |
| `npm run test:react` | conformance testy webu v Chromiu |
| `npm run test:swift` | conformance testy iOS (XCUITest) |
| `npm run check:swift` | jen typová kontrola Swift výstupu |
| `npm run test:compose` | conformance testy Androidu (Robolectric) |
| `npm run test:react-native` | conformance testy React Native (Jest, React Native Testing Library) |
| `npm run test:angular` | conformance testy Angularu v Chromiu (potřebuje `npm ci --prefix packages/angular`) |
| `npm run test:angular:idioms` | stejná sada testů Angularu s jinými než výchozími idiomy stacku |
| `npm run test:one -- <ID…>` | conformance testy vybraných komponent na Reactu, React Native a Angularu se stručným výpisem (`--target`) |
| `npm run notes -- <ID…>` | poznámky k implementaci vybraných komponent na Reactu, React Native a Angularu (`--target`) |
| `npm run figma:import` | review diff vizuálních úprav z Figmy (`--apply` je zapíše do seedu) |
| `npm run project -- export --to <složka> [ID…]` | zkopíruje manifesty (i se závislostmi), schémata, profily a seed do `<složka>/morphical/`, nic nepřepíše |
| `npm run project -- check <složka>` | kontrola lokálních manifestů projektu: schéma, závislosti, cykly, co projekt změnil |
| `npm run project -- generate <složka> --into <balíček>` | tokeny, kontrakty a testy z lokálních manifestů projektu (`--target react`, `angular`, `react-native`, `swiftui`, `compose`) |
| `npm run project -- stamp <složka>` | doplní otisk vstupů a výstupu do hlaviček komponent projektu a do jeho lockfilu (`--model`, `--via`) |
| `npm run project -- verify <složka>` | pro CI a pre-commit: selže na ručně upraveném, neorazítkovaném nebo zastaralém kódu |
| `npm run project -- upgrade <složka>` | porovná manifesty projektu s aktuálním jádrem: nezměněné aktualizuje (`--apply`), u upravených navrhne změny k review |
| `npm run docs:data` | export spec, katalogu a výsledků conformance do jednoho JSON pro dokumentaci na webu (`build/docs/`) |
| `npm run openui` | exportuje manifesty komponent do souboru specifikace OpenUI (`build/openui/openui.yaml`, jen props a události); projekty použijí `npx morphical openui` |
| `npm run badge` | sestaví badge „Built with Morphical“: SVG pro web, všechny snippety v JSON a náhled (`build/badge/`); projekty použijí `npx morphical badge` |

Výstup generování jde do `build/`, výsledky conformance po targetech do `build/conformance/<target>.json`.

## Jak s tím pracovat

### Instalace CLI do projektu

```bash
npm i -D morphical@0.8.0          # nebo bez instalace: npx morphical@0.8.0 <příkaz>
npx morphical catalog button                  # co Morphical nabízí, ● = už je v projektu
npx morphical export --target react ACT-01    # manifesty se závislostmi do morphical/, odkaz v AGENTS.md a CLAUDE.md
npx morphical check                           # lokální manifesty a jejich mantinely
npx morphical generate --target react --into ui
npx morphical verify                          # v CI: žádný ručně upravený ani zastaralý vygenerovaný kód
```

Balíček nese manifesty, schémata, profily platforem, recepty tokenů, katalog, průvodce i skilly, takže AI nástroj
v projektu najde nové specifikace v `node_modules/morphical` a v CLI. Projekty bez Node spustí stejně
`node <checkout>/bin/morphical.mjs`. Instalaci, všechny příkazy a běžné úlohy popisuje [docs/cli.md](docs/cli.md)
(anglicky, také na [morphical.io/docs/cli](https://morphical.io/docs/cli/)).

### Použít Morphical ve vlastním projektu

0. Postupuj podle [průvodce](docs/guide.md). Skill nebo plugin pro AI tě jím může provést, ale není podmínkou.
1. Uprav `brand/seed.yaml` podle své značky (nebo ho odvoď z ukázky UI) a spusť `npm run tokens`.
2. Vyber target. Existuje-li profil (`core/platforms/`), použij jeho kontrakty a testy. Pro novou platformu napiš
   profil a překlad scénářů. Schéma spec se nemění.
3. Nech LLM napsat komponenty podle spec, kontraktu a návodu v [`docs/targets.md`](docs/targets.md), v pořadí
   závislostí (vrstvy z `build/graph.json`).
4. Spusť conformance testy. Co neprojde, se opravuje přes spec, tokeny nebo harness, ne ručním zásahem
   do vygenerovaného kódu.
5. Manifesty si nech. Generování zkopíruje manifest každé komponenty (i manifesty jejích závislostí) do projektu.
   Od té chvíle je lokální kopie zdrojem pravdy pro projekt a jeho AI nástroje: specifická úprava jde nejdřív
   do lokálního manifestu, pak do kódu a testů. K původnímu manifestu v Morphicalu se už nesahá, takže se kontext
   vyvíjí s projektem a drží závislosti mezi komponentami ([rozhodnutí D9](docs/generation-flow.md#manifests-in-the-project-d9)).
   `check` hlídá, co manifest označuje jako pevné, i jeho invarianty ([D11–D13](docs/generation-flow.md#manifest-as-source-ai-as-compiler-d11d13)).

### Přidat nebo změnit komponentu

1. Přečti [`docs/component-spec.md`](docs/component-spec.md) a vzorovou spec `ACT-01.button.yaml`.
2. Napiš spec v `core/components/` (až když mají spec všechny její závislosti) a spusť `npm run validate`.
3. `npm run generate` vyrobí kontrakty a testy. Implementaci napíše LLM. Nové soubory orazítkuj otisky
   (`npm run stamp -- --model <id> --via <skill>`); `npm run verify` musí projít.
4. Spusť testy targetů. Až projdou na všech, označ položku v `CATALOG.md` jako ☑.
5. Každá změna aktualizuje `docs/` a [`CHANGELOG.md`](CHANGELOG.md).

## Pravidla

- **Vygenerovaný výstup se needituje ručně.** Změny jdou přes spec nebo seed a tokeny, chyby harnessu a šablon
  se opravují v nich a komponenta se přegeneruje.
- **Ve spec nejsou platformní detaily.** Rozdíly platforem patří do profilů, mechanismus konkrétní platformy jen
  do `platforms.<target>` ve spec.
- **Scénář, který na platformě neplatí, je splněný.** Nepřeložený scénář je dluh a hotovou komponentu blokuje.
- **Figma je volitelná.** Nic v kontextu ani v nástrojích na ní nezávisí.

## Dokumentace (anglicky)

- [`docs/guide.md`](docs/guide.md): průvodce krok za krokem od obrázku, Figmy nebo rozhovoru ke komponentám v projektu
- [`docs/generation-flow.md`](docs/generation-flow.md): rozhodnutí D1–D10 a procesy tvorby spec a buildu kontextu
- [`docs/component-spec.md`](docs/component-spec.md): jak psát spec komponent a chování, slovník přístupnosti
- [`docs/tokens.md`](docs/tokens.md): seed, recepty a režimy tokenů
- [`docs/icons.md`](docs/icons.md): katalog ikon a vlastní ikony projektu
- [`docs/targets.md`](docs/targets.md): kontrakt generátoru, profily platforem, stav; po platformách v [`docs/targets/`](docs/targets/) (React, Angular, SwiftUI, Compose, React Native, Figma)
- [`docs/review-mvp.md`](docs/review-mvp.md): nálezy z review spec MVP
- [`docs/brand.md`](docs/brand.md): použití názvu a značky, badge „Built with Morphical“
- [`docs/mcp.md`](docs/mcp.md): MCP server pro AI klienty (`npx morphical mcp`, jen pro čtení)

Projekt je zatím ve vývoji (verze `0.0.0`, spec ve stavu `draft`).

## Průvodce pro AI (volitelně)

Postup funguje s libovolným AI nástrojem i bez něj: je v [`docs/guide.md`](docs/guide.md) a v nástrojích. Složka
`skills/` přidává skilly průvodce (formát `SKILL.md`): `morphical` provede od obrázku, Figmy nebo rozhovoru
k ověřeným komponentám, `morphical-react`, `morphical-swiftui`, `morphical-compose`, `morphical-react-native` a `morphical-angular` píšou kód pro jednu platformu,
`morphical-new-target` přidá platformu. Každý AI klient, který umí MCP, může použít Morphical MCP server jen pro čtení
(`npx morphical mcp`, [`docs/mcp.md`](docs/mcp.md)): katalog, manifesty, kontext pro jednu komponentu na jednom cíli,
`check` a `verify` jako data. V Claude Code je repozitář zároveň plugin s těmito skilly, MCP serverem a hookem, který po
každé úpravě zkontroluje manifesty projektu:

```
/plugin marketplace add oskarkalas/morphical
/plugin install morphical@morphical
```

## Příspěvky

Příspěvky jsou vítané. Nejdřív si přečti [`CONTRIBUTING.md`](CONTRIBUTING.md): každý commit potřebuje podpis DCO
(`git commit -s`).

## Podpora

Morphical je zdarma a open source. Pokud ti šetří čas, můžeš jeho vývoj podpořit:

[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-GitHub-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/oskarkalas)

## Licence

Kód, spec, tokeny i dokumentace jsou pod licencí [Apache 2.0](LICENSE). Jméno „Morphical“ a logo licence
nepokrývá, viz [`NOTICE`](NOTICE).
