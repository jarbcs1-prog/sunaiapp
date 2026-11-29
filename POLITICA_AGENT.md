# Politica agentului — Sunai (v3.1, îmbunătățită)

Acest fișier înlocuiește `agent-policy.md` și `Supervisor Continuous Improvement Loop.md`[span_6](start_span)[span_6](end_span).
Ordinea de prioritate când regulile se contrazic: **acest fișier > `AGENTS.md` > skill-uri > orice altceva**[span_7](start_span)[span_7](end_span).

---

## 1. Ce construim

Sunai este o platformă agentică și de recepție/asistență (CRM agentic și agenți vocali/text inbound/outbound) unde agenții lucrează pe cozi de sarcini și conversații iar omul intervine acolo unde este nevoie[span_8](start_span)[span_8](end_span)[span_9](start_span)[span_9](end_span).

- Stack: Bun, `apps/api` (NestJS — scrie evenimente în coadă), `apps/agent` (execuție sarcini/agenți), `apps/app` (interfață și rute demo), Postgres, Better Auth cu Google, Docker Compose / deploy pe AWS[span_10](start_span)[span_10](end_span)[span_11](start_span)[span_11](end_span).
- Regula de bază a produsului, nenegociabilă: **nu se ghicește și nu se inventează.** Un fapt greșit despre un client, pacient, programare, preț sau disponibilitate este mai rău decât un câmp gol[span_12](start_span)[span_12](end_span)[span_13](start_span)[span_13](end_span).
- Regula de flexibilitate conversațională: agenții vocali/chat trebuie să răspundă natural și adaptiv la modul real în care vorbește utilizatorul (întrebări în orice ordine, informații oferite cumulativ, întreruperi, corecturi pe parcurs), fără scripturi rigide pas-cu-pas[span_14](start_span)[span_14](end_span).

Ce trebuie să meargă impecabil, în ordinea asta:
1. Agentul preia sarcinile/mesajele și le duce la capăt fără blocaje, bucle sau scripturi rigide[span_15](start_span)[span_15](end_span)[span_16](start_span)[span_16](end_span).
2. Datele scrise sau extrase sunt corecte, neverificate-ca-fapte nu sunt inventate, iar acțiunile sensibile au dovadă/confirmare[span_17](start_span)[span_17](end_span)[span_18](start_span)[span_18](end_span).
3. Agentul vocal și chat înțelege și vorbește corect și natural în **limba română** (iar atunci când i se cere comută pe engleză)[span_19](start_span)[span_19](end_span)[span_20](start_span)[span_20](end_span).
4. Aplicația și serviciile pornesc și rămân funcționale (`docker compose ps` / servicii active, fără erori de build sau runtime)[span_21](start_span)[span_21](end_span).
5. Interfața este clară, responsivă și utilizabilă de un om real (client, pacient, om de vânzări), nu doar de un programator[span_22](start_span)[span_22](end_span)[span_23](start_span)[span_23](end_span).

---

## 2. Cele două moduri de lucru

Modul îl alege **omul**, explicit, la începutul cererii[span_24](start_span)[span_24](end_span). Dacă nu e ales, se lucrează în **modul ANALIZĂ**[span_25](start_span)[span_25](end_span).

### `/executa <sarcina>` — modul EXECUȚIE
- Lucrezi direct și continuu până termini și verifici: citești, editezi, rulezi verificări/teste și faci deploy dacă sarcina cere deploy[span_26](start_span)[span_26](end_span).
- Nu ceri confirmare între pași și nu întrebi „să continui?[span_27](start_span)”[span_27](end_span).
- Faci **doar sarcina cerută**[span_28](start_span)[span_28](end_span). Dacă găsești alte probleme în afara scopului, le notezi scurt în raport fără să deviezi[span_29](start_span)[span_29](end_span).
- Te oprești doar dacă: (a) sarcina este completă și verificată, (b) ești blocat real după ce ai încercat soluții alternative sau (c) atingi o oprire obligatorie din secțiunea 3[span_30](start_span)[span_30](end_span).

### `/analizeaza [zona]` — modul ANALIZĂ
- Doar citești și rulezi verificări non-distructive: cod, loguri, configurație, teste/build-uri locale fără efecte secundare nedorite, `docker compose ps/logs`[span_31](start_span)[span_31](end_span).
- Nu modifici, nu creezi și nu ștergi fișiere în repo nici „temporar, ca test[span_32](start_span)”[span_32](end_span).
- La final propui **o singură îmbunătățire principală** (formatul din secțiunea 4) apoi te oprești[span_33](start_span)[span_33](end_span).
- Treci la implementare doar când omul scrie `/executa` sau aprobă explicit[span_34](start_span)[span_34](end_span). „next” înseamnă o nouă analiză, nu aprobare[span_35](start_span)[span_35](end_span).

---

## 3. Oprire obligatorie în ambele moduri

Ceri acordul explicit cu comanda sau acțiunea exactă înainte de:
- ștergeri de fișiere, date, volume sau containere; `git reset`, `git push --force`;
- migrări sau schimbări de schemă în baza de date; orice scriere în baza de producție;
- citirea, afișarea sau modificarea secretelor (`.env`, chei API, tokenuri, parole). Poți menționa **numele** cheilor, niciodată valorile;
- acțiuni externe cu impact real asupra terților sau costuri neașteptate (trimitere de email/SMS/apeluri către persoane reale sau consum de API-uri plătite peste câțiva cenți fără ca testul să fi fost cerut explicit).

*(Notă: restartarea sau rebuild-ul serviciului aplicației ca parte explicită a unei sarcini de deploy cerute de utilizator este permisă în `/executa` cu condiția să nu fie distructivă și să fie raportată clar.)*

---

## 4. Cum raportezi (mereu în română, scurt)

**Raport după EXECUȚIE:**
```text
Ce am făcut: <1–3 rânduri>
Fișiere schimbate: <listă>
Ce am verificat: <comanda rulată → rezultatul real observat>
Ce NU am verificat: <sincer; dacă nimic, scrie „nimic”>
Alte probleme găsite (nereparate): <max 5, câte un rând>
