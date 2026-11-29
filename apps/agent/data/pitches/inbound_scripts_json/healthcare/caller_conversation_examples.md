# Sunai — Spitalul Clinic Sunai

## Exemple de conversații telefonice (Inbound Receptionist)

Acest document conține tipuri de apeluri pe care le poate gestiona Sunai, recepționera virtuală AI a Spitalului Clinic Sunai din București.

---

## 1. Pacient nou — Programare consultație (`patient_new`)

**Scenariu:** Un pacient vrea să se programeze la o consultație la cardiologie.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună ziua. Vreau să mă programez pentru o consultație. |
| 3 | Sunai | Am înțeles motivul apelului: Doriți să vă programați pentru o consultație medicală. Cum vă numiți, vă rog? |
| 4 | Apelant | Mă numesc Popescu Ion. |
| 5 | Sunai | Am înțeles numele: Polonia, Olanda, Polonia, Egipt, Suedia, China, Uruguay, Popescu și India, Olanda, Norvegia, Ion. Este corect? |
| 6 | Apelant | Da. |
| 7 | Sunai | Vă mulțumesc pentru confirmare. Care este numărul dumneavoastră de telefon? |
| 8 | Apelant | 0722334455. |
| 9 | Sunai | Numărul de telefon: 0 7 2 2 3 3 4 4 5 5. Este corect? |
| 10 | Apelant | Da. |
| 11 | Sunai | Vă mulțumesc încă o dată pentru confirmare. La ce secție doriți să vă programați: la cardiologie, neurologie, pediatrie, obstetrică-ginecologie sau medicină de familie? |
| 12 | Apelant | Cardiologie. |
| 13 | Sunai | Aveți numele doctorului specialist sau vă fac programarea la oricare dintre doctorii disponibili la momentul respectiv? |
| 14 | Apelant | Dr. Andrei Popescu, dacă este posibil. |
| 15 | Sunai | Pentru ce dată doriți programarea? |
| 16 | Apelant | Luni, 15 iunie. |
| 17 | Sunai | La ce oră? |
| 18 | Apelant | Ora 10:00. |
| 19 | Sunai | Pe scurt, care este motivul pentru care veniți la consultație? |
| 20 | Apelant | Sufăr de tensiune arterială ridicată. |
| 21 | Sunai | Aveți asigurare de sănătate? Daca da, o să vă rog să aduceți cu dumneavoastră un ID valabil și actele de asigurare. |
| 22 | Apelant | Da, am asigurare. |
| 23 | Sunai | Am adăugat acum informația la detaliile programării. |
| 24 | Apelant | Vă mulțumesc. |
| 25 | Sunai | Plăcerea este a mea. Confirm că toate datele dumneavoastră au fost introduse cu succes in sistem. Vă vom confirma detaliile finale ale programării prin SMS în maxim 15 minute. Vă urez o zi excelentă! |

### Rezultatul structurat (JSON)

```json
{
  "intent": "patient_new",
  "updated_slots": {
    "patient_name": "Popescu Ion",
    "patient_phone": "0722334455",
    "department": "cardiologie",
    "doctor": "Dr. Andrei Popescu",
    "appointment_date": "15 iunie",
    "appointment_time": "10:00",
    "reason": "Tensiune arterială ridicată",
    "other_info": "Are asigurare de sănătate"
  },
  "next_missing_slot": null,
  "spoken_reply_ro": "Plăcerea este a mea. Confirm că toate datele dumneavoastră au fost introduse cu succes in sistem. Vă vom confirma detaliile finale ale programării prin SMS în maxim 15 minute. Vă urez o zi excelentă!"
}
```

---

## 2. Pacient eliberat — Verificare / Returnare (`patient_returning`)

**Scenariu:** Un pacient care a fost recent eliberat din spital apelează pentru o verificare post-operatorie.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Salut. Am fost eliberat saptamana trecută după o operație de hernie și am o problemă cu incizia. |
| 3 | Sunai | Am înțeles motivul apelului: Sunteți un pacient care a fost eliberat recent. Cum vă numiți, vă rog? |
| 4 | Apelant | Da, mă numesc Ionescu Maria. |
| 5 | Sunai | Am înțeles numele: Anglia, Nicolae, Germania, Ion — Ionescu, Maria. Este corect? |
| 6 | Apelant | Da. |
| 7 | Sunai | Vă mulțumesc pentru confirmare. Care este numărul dumneavoastră de telefon? |
| 8 | Apelant | 0733445566. |
| 9 | Sunai | Numărul de telefon: 0 7 3 3 4 4 5 5 6 6. Este corect? |
| 10 | Apelant | Da. |
| 11 | Sunai | Vă mulțumesc încă o dată pentru confirmare. Care este motivul pentru care ne contactați? |
| 12 | Apelant | Incizia este iritată și dureroasă. Nu știu dacă este infectată. |
| 13 | Sunai | Vă transfer acum apelul la doctorul de gardă care vă va ajuta cu această problemă. Vă mulțumesc pentru apel și vă urez însănătoșire rapidă. O zi bună! |

### Rezultatul structurat (JSON)

```json
{
  "intent": "patient_returning",
  "updated_slots": {
    "patient_name": "Ionescu Maria",
    "patient_phone": "0733445566",
    "reason": "Incizia este iritată și dureroasă. Nu știu dacă este infectată."
  },
  "next_missing_slot": null,
  "spoken_reply_ro": "Vă transfer acum apelul la doctorul de gardă care vă va ajuta cu această problemă. Vă mulțumesc pentru apel și vă urez însănătoșire rapidă. O zi bună!"
}
```

---

## 3. Urgențe / Ambulanță (`emergency_room`)

**Scenariu:** Un apelant descrie simptome îngrijorătoare și are nevoie de îndrumare la Secția Urgențe.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Am o durere de piept mare de aproape jumătate de oră, mă simt foarte rău. |
| 3 | Sunai | Vă rog să apelați imediat la 112 sau să veniți direct la Serviciul de Urgențe, etajul 1, deschis 24/7. |

### Rezultatul structurat (JSON)

```json
{
  "intent": "emergency_room",
  "updated_slots": {},
  "next_missing_slot": null,
  "spoken_reply_ro": "Vă rog să apelați imediat la 112 sau să veniți direct la Serviciul de Urgențe, etajul 1, deschis 24/7."
}
```

---

## 4. Distribuitor / Furnizor de materiale medicale (`supplier`)

**Scenariu:** Un reprezentant al unei companii de distribuție medicală vrea să propună produselor spitalului.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună ziua. Sună de la MedSupply Distribuție. Am o ofertă de gante chirurgicale sterile pentru dvs. |
| 3 | Sunai | Mulțumesc. Am înțeles că sunăți de la MedSupply Distribuție. Vă rog, spuneți-mi numele dumneavoastră și funcția în companie. |
| 4 | Apelant | Mă numesc Georgescu Andrei și sunt reprezentant de vânzări. |
| 5 | Sunai | Am înțeles numele: Germania, România, Moldova — Georgescu, Andrei. Este corect? |
| 6 | Apelant | Da. |
| 7 | Sunai | Vă mulțumesc pentru confirmare. Care este numărul dumneavoastră de telefon? |
| 8 | Apelant | 0744556677. |
| 9 | Sunai | Numărul de telefon: 0 7 4 4 5 5 6 6 7 7. Este corect? |
| 10 | Apelant | Da. |
| 11 | Sunai | Vă mulțumesc încă o dată. Care este adresa dumneavoastră de e-mail? |
| 12 | Apelant | Andrei punct Georgescu arond medsupply punct ro. |
| 13 | Sunai | Adresa: andrei.georgescu@medsupply.ro. Este corect? |
| 14 | Apelant | Da. |
| 15 | Sunai | Mulțumesc. Ce produse sau serviciu doriți să vă propuneți spitalului nostru? |
| 16 | Apelant | Gante chirurgicale sterile, maschi chirurgicale și bluze de protecție. |
| 17 | Sunai | Care este scopul principal al acestui telefon? |
| 18 | Apelant | Vrem să vă propunem un contract de livrare pentru următorul an. |
| 19 | Sunai | Mulțumesc. Vom trimite detaliile dumneavoastră echipei de achiziții și vă vom răspunde în cel mai scurt timp. Vă mulțumim pentru apel și vă urez o zi excelentă! |

### Rezultatul structurat (JSON)

```json
{
  "intent": "supplier",
  "updated_slots": {
    "company_name": "MedSupply Distribuție",
    "contact_name": "Georgescu Andrei",
    "contact_phone": "0744556677",
    "contact_email": "andrei.georgescu@medsupply.ro",
    "products": "Gante chirurgicale sterile, maschi chirurgicale și bluze de protecție",
    "reason": "Vrem să vă propunem un contract de livrare pentru următorul an."
  },
  "next_missing_slot": null,
  "spoken_reply_ro": "Mulțumesc. Vom trimite detaliile dumneavoastră echipei de achiziții și vă vom răspunde în cel mai scurt timp. Vă mulțumim pentru apel și vă urez o zi excelentă!"
}
```

---

## 5. Terță parte — Asigurare / Legal / Institutii (`third_party`)

**Scenariu:** Un reprezentant al unei companii de asigurare apelează pentru a verifica o facturare medicală.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună ziua. Sună de la Asigurari UniMed. Vrem să verificăm o facturare pentru un pacient. |
| 3 | Sunai | Mulțumesc. Am înțeles că sunăți de la Asigurari UniMed. Vă rog, spuneți-mi numele dumneavoastră și funcția în companie. |
| 4 | Apelant | Mă numesc Popa Elena și sunt specialist de facturare. |
| 5 | Sunai | Am înțeles numele: Popa, Elena. Este corect? |
| 6 | Apelant | Da. |
| 7 | Sunai | Vă mulțumesc pentru confirmare. Care este numărul dumneavoastră de telefon? |
| 8 | Apelant | 0755667788. |
| 9 | Sunai | Numărul de telefon: 0 7 5 5 6 6 7 7 8 8. Este corect? |
| 10 | Apelant | Da. |
| 11 | Sunai | Vă mulțumesc încă o dată. Care este adresa dumneavoastră de e-mail? |
| 12 | Apelant | Elena punct Popa arond unimed punct ro. |
| 13 | Sunai | Adresa: elena.popa@unimed.ro. Este corect? |
| 14 | Apelant | Da. |
| 15 | Sunai | Mulțumesc. Cu ce ajutor doriți de la spitalul nostru? |
| 16 | Apelant | Avem nevoie de factura detaliată pentru pacientul Popescu Ion, CNP 1900101020304, consultație din 15 iunie. |
| 17 | Sunai | Mulțumesc. Vom trimite cererea dumneavoastră la echipa corespunzătoare și vă vom răspunde ulterior. |

### Rezultatul structurat (JSON)

```json
{
  "intent": "third_party",
  "updated_slots": {
    "organization": "Asigurari UniMed",
    "contact_name": "Popa Elena",
    "contact_phone": "0755667788",
    "contact_email": "elena.popa@unimed.ro",
    "reason": "Avem nevoie de factura detaliată pentru pacientul Popescu Ion, CNP 1900101020304, consultație din 15 iunie."
  },
  "next_missing_slot": null,
  "spoken_reply_ro": "Mulțumesc. Vom trimite cererea dumneavoastră la echipa corespunzătoare și vă vom răspunde ulterior."
}
```

---

## 6. Numar gresit (`wrong_number`)

**Scenariu:** Un apelant a apelat gresit si nu vrea sa contacted spitalul.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună, mă scuzati, am apelat greșit. Vreau serviciul de taxi. |
| 3 | Sunai | Ați apelat la Spitalul Clinic Sunai. Dacă nu doriți să contactați spitalul, vă rugăm să verificați numărul. Vă rugăm să vă uitati de acest apel. O zi bună! |

### Rezultatul structurat (JSON)

```json
{
  "intent": "wrong_number",
  "updated_slots": {},
  "next_missing_slot": null,
  "spoken_reply_ro": "Ați apelat la Spitalul Clinic Sunai. Dacă nu doriți să contactați spitalul, vă rugăm să verificați numărul. Vă rugăm să vă uitati de acest apel. O zi bună!"
}
```

---

## 7. Apelant aleatoriu — `general_caller`

**Scenariu:** Un apelant care nu stie ce servicii ofera spitalul si intreaba cum il poate indruma agentul.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună. Ziceți-mi ce pot face pentru mine! Nu știu unde am apelat. |
| 3 | Sunai | Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Răspund 24/7, ajut cu programări, informații despre servicii și medici, și orientez cazurile urgente. Cu ce vă pot ajuta concret? |
| 4 | Apelant | Am nevoie de o consultatie de pediatrie pentru copilul meu. |
| 5 | Sunai | Doriți să programați o consultatie medicală? Cum vă numiți, vă rog? |

### Rezultatul structurat (JSON)

```json
{
  "intent": "patient_new",
  "updated_slots": {},
  "next_missing_slot": "patient_name",
  "spoken_reply_ro": "Doriți să programați o consultatie medicală? Cum vă numiți, vă rog?"
}
```

---

## 8. Livrare mancare / Curieri (`food_delivery`)

**Scenariu:** Un reprezentant al unei companii de livrare mancare vrea sa livreze la spital.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună ziua. Sună de la Pizza Express, am o livrare pentru un pacient din spital. |
| 3 | Sunai | Mulțumesc. Am înțeles că sunăți de la Pizza Express. Ce livrați și către care persoana de la spital? |
| 4 | Apelant | Livram o pizza mare cu ciuperci pentru pacientul Popescu Ion, camera 305. |
| 5 | Sunai | Care este numărul dumneavoastră de telefon? |
| 6 | Apelant | 0766778899. |
| 7 | Sunai | Numărul de telefon: 0 7 6 6 7 7 8 8 9 9. Este corect? |
| 8 | Apelant | Da. |
| 9 | Sunai | Mulțumesc. Vă voi indica la recepția spitalului sau la bucătărie, în funcție de comanda. Mulțumim și o zi bună! |

### Rezultatul structurat (JSON)

```json
{
  "intent": "food_delivery",
  "updated_slots": {
    "company_name": "Pizza Express",
    "contact_name": null,
    "contact_phone": "0766778899",
    "reason": "Livrare pizza mare cu ciuperci pentru pacientul Popescu Ion, camera 305."
  },
  "next_missing_slot": null,
  "spoken_reply_ro": "Vă mulțumim. Vă voi indica la recepția spitalului sau la bucătărie, în funcție de comanda. O zi bună!"
}
```

---

## 9. Altfel (`other`)

**Scenariu:** Un apelant cu o cerere neclasificata (de exemplu, informatii despre parcare sau orar de vizitatii).

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună ziua. Care este orarul de vizitări în spital? |
| 3 | Sunai | Spune-mi, vă rog, ce aveți nevoie. |
| 4 | Apelant | Mă interesează orarul de vizitări pentru pacienții internați. |
| 5 | Sunai | Cum vă numiți, vă rog, și cum vă pot contacta ulterior? |
| 6 | Apelant | Mă numesc Marinescu Dana. |
| 7 | Sunai | Am înțeles numele: Marinescu, Dana. Este corect? |
| 8 | Apelant | Da. |
| 9 | Sunai | Mulțumesc pentru confirmare. Care este numărul dumneavoastră de telefon? |
| 10 | Apelant | 0777889900. |
| 11 | Sunai | Numărul de telefon: 0 7 7 7 8 8 9 9 0 0. Este corect? |
| 12 | Apelant | Da. |
| 13 | Sunai | Mulțumesc. Vom trimite cererea dumneavoastră la echipa corespunzătoare și vă vom răspunde ulterior. O zi bună! |

### Rezultatul structurat (JSON)

```json
{
  "intent": "other",
  "updated_slots": {
    "contact_name": "Marinescu Dana",
    "contact_phone": "0777889900",
    "reason": "Mă interesează orarul de vizitări pentru pacienții internați."
  },
  "next_missing_slot": null,
  "spoken_reply_ro": "Mulțumesc. Vom trimite cererea dumneavoastră la echipa corespunzătoare și vă vom răspunde ulterior. O zi bună!"
}
```

---

## 10. Consent GDPR (protectia datelor personale)

**Scenariu:** Inainte de a colecta datele pacientului, agentul solicita consentimentul pentru prelucrare.

### Transcrierea conversației

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Clinic Sunai. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Vreau sa ma programez la cardiologie. |
| 3 | Sunai | Doriți sa programati o consultație medicală? Inainte de a colecta datele dumneavoastră, va informam ca conversatia este transcrisă si datele sunt preluate conform politicii de confidentialitate disponibile la https://sunaiapp.duckdns.org/privacy. Va acordati consentimentul pentru prelucrarea datelor personale? |
| 4 | Apelant | Da, sunt de acord. |
| 5 | Sunai | Mulțumesc. Confirmat. Cum vă numiți, vă rog? |

### Rezultatul structurat (JSON) — după consent

```json
{
  "intent": "patient_new",
  "updated_slots": {},
  "next_missing_slot": "patient_name",
  "spoken_reply_ro": "Mulțumesc. Confirmat. Cum vă numiți, vă rog?"
}
```

> **Notă GDPR:** Consentimentul este stocat in sesiune (`privacyConsent: true`, `privacyConsentAt: timestamp`). Datele pot fi exportate (`GET /session`) sau sterse (`DELETE /session`) oricet Timp.

---

## 11. Acuratetea intakii datelor — Exemplificari

### 11a. Alfabetul romanesc (spelling alphabet)

**Apelant dicteaza numele literă cu literă, conform alfabetului de prenume romanesc:**

| Apelant spune | Sunai scrie |
|---------------|-----------------|
| Ana | A |
| Barbu | B |
| Constantin | C |
| Dumitru | D |
| Elena | E |
| Filip | F |
| George | G |
| Horia | H |
| Ion | I |
| Jana | J |
| Kilo | K |
| Lucia | L |
| Maria | M |
| Nicolae | N |
| Olga | O |
| Petre | P |
| Radu | R |
| Sandu | S |
| Tudor | T |
| Ursula | U |
| Vasile | V |
| Whisky | W |
| Xenia | X |
| Yankee | Y |
| Zamfir | Z |

Exemplu complet: Apelant spune "Ana, Nicolae, Dumitru, Ion — Popescu" → Sunai scrie "Popescu Ion" și citește înapoi: "Dacă am înțeles corect, numele dumneavoastră este Popescu Ion. Este corect?"

### 11b. Normalizarea pronuntiei (emailuri)

| Apelant spune | Sunai scrie |
|---------------|-----------------|
| popescu punct maria arond gimeil punct com | popescu.maria@gmail.com |
| andrei punct ionescu arond iahu punct com | andrei.ionescu@yahoo.com |
| elena punct dumitru arond iahu punct ro | elena.dumitru@yahoo.ro |
| andrei punct georgescu arond medsupply punct ro | andrei.georgescu@medsupply.ro |

Punct = ., Arond = @, Punct com = .com, Punct ro = .ro, Liniuta de jos = _, Liniuta / Cratima = -

### 11c. Read-back confirmare (protocol obligatoriu)

Nu vreo slot este marcat ca `confirmed` pana nu apelantul confirma cu "da".

| Pas | Sunai spune | Apelant raspunde | Rezultat |
|-----|-----------------|------------------|----------|
| 1 | "Am înțeles numele: Popescu Ion. Este corect?" | "Da." | Slot `patient_name` = confirmed |
| 2 | "Numărul de telefon: 0 7 2 2 3 3 4 4 5 5. Este corect?" | "Nu, greșit." | Slot `patient_name` resetat, se solicită repetare |
| 3 | "Nu am auzit clar. Va rugam sa repetati informatia." | (apelant repeta corect) | Procesul repornit |

---

## 11c. Exemplu — Preluare Rezultate Analize (`lab_results`)

**Scenariu:** Pacientul cere rezultatele analizei facute ieri; un rezultat (TSH) este inca in lucru.

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Privat Sfânta Maria. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună ziua. Am facut niste analize ieri si vreau sa stiu daca au iesit rezultatele. |
| 3 | Sunai | Desigur, vă pot verifica. Îmi puteți spune numele dumneavoastră complet, vă rog? |
| 4 | Apelant | Ionescu Andrei Mihai. |
| 5 | Sunai | Mulțumesc, domnule Ionescu. Pentru verificare, îmi puteți spune data nașterii? |
| 6 | Apelant | 8 iunie 1989. |
| 7 | Sunai | Vă mulțumesc. Pentru protecția datelor dumneavoastră medicale, îmi puteți confirma ultimele 4 cifre din CNP? |
| 8 | Apelant | Da, 1234. |
| 9 | Sunai | Vă mulțumesc, identitatea a fost confirmată. Văd în sistem că ieri, 27 noiembrie, ați recoltat un set de analize: hemoleucogramă completă, glicemie, colesterol total, trigliceride și TSH. Este corect? |
| 10 | Apelant | Da, exact acelea sunt. |
| 11 | Sunai | Verific stadiul lor. Un moment, vă rog. |
| 12 | Sunai | Vă mulțumesc pentru răbdare. Hemoleucograma, glicemia și colesterolul sunt deja validate și disponibile. TSH-ul este încă în lucru la laborator și va fi gata cel mai probabil mâine dimineață, până la ora 10:00. |
| 13 | Apelant | Aha, deci nu sunt toate gata. Pot să le văd pe cele care sunt gata? |
| 14 | Sunai | Da, sigur. Aveți două variante. Le puteți vizualiza imediat în contul dumneavoastră de pacient din aplicația noastră sau pe site, secțiunea Rezultate Analize, sau vi le pot trimite acum pe adresa de email înregistrată. Care variantă preferați? |
| 15 | Apelant | Trimiteți-mi-le pe email, vă rog. Nu am aplicația instalată. |
| 16 | Sunai | Am trimis acum un email cu rezultatele parțiale, în format PDF protejat cu parolă. Parola este data dumneavoastră de naștere în format ZZLLAAAA, adică 08061989. Îmi puteți spune, vă rog, dacă ați primit emailul pe adresa de pe care v-am trimis acum? |
| 17 | Apelant | Stai să verific. Da, tocmai a intrat. Mulțumesc. |
| 18 | Sunai | Cu plăcere. Doriți să vă citesc pe scurt valorile principale, sau preferați să le discutați direct cu medicul dumneavoastră? |
| 19 | Apelant | Dacă se poate, spuneți-mi pe scurt, că sunt puțin îngrijorat de colesterol. |
| 20 | Sunai | Desigur. Glicemia este 92 mg/dl, în intervalul normal. Colesterolul total este 212 mg/dl, ușor peste limita superioară de 200 mg/dl. Trigliceridele sunt 145 mg/dl, în interval normal. Hemoleucograma este în limite normale. Vă reamintesc că interpretarea oficială o face medicul curant, eu doar vă transmit valorile din raport. |
| 21 | Apelant | Și pentru TSH trebuie să mai sun mâine? |
| 22 | Sunai | Nu este nevoie să sunați din nou. Vă vom trimite automat un SMS și un email mâine când rezultatul TSH va fi gata. |
| 23 | Apelant | Mulțumesc. |
| 24 | Sunai | Recapitulăm: ați primit pe email rezultatele parțiale, iar TSH-ul va fi trimis automat mâine până la ora 10:00. Mai pot să vă ajut cu altceva astăzi? La revedere! |

### Rezultatul structurat (JSON)

```json
{
  "intent": "lab_results",
  "updated_slots": {
    "patient_name": "Ionescu Andrei Mihai",
    "patient_dob": "1989-06-08",
    "patient_cnp_last4": "1234",
    "delivery_method": "email",
    "result_password": "08061989",
    "pending_result_auto_notify": true,
    "available_results": ["hemoleucogramă", "glicemie", "colesterol total", "trigliceride"],
    "pending_result": "TSH",
    "pending_time": "mâine până la 10:00",
    "follow_up_offered": true,
    "follow_up_declined": true
  },
  "next_missing_slot": null,
  "spoken_reply_ro": "Recapitulăm: ați primit pe email rezultatele parțiale, iar TSH-ul va fi trimis automat mâine până la ora 10:00. Mai pot să vă ajut cu altceva astăzi? La revedere!"
}
```

---

## 11d. Exemplu — Programare Pediatrie pentru Copil (`patient_new`)

**Scenariu:** Parintele programare o consultatie pediatrie pentru copila cu febra, inclusiv triaj si test rapid streptococ.

| # | Rol | Text |
|---|-----|------|
| 1 | Sunai | Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Privat Sfânta Maria din București. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi? |
| 2 | Apelant | Bună ziua. Aș vrea o programare pentru fetița mea la pediatrie, vă rog. Are febră de două zile. |
| 3 | Sunai | Îmi pare rău să aud că fetița dumneavoastră nu se simte bine. Vă ajut imediat. Pentru început, îmi puteți spune numele dumneavoastră complet, ca părinte? |
| 4 | Apelant | Dumitru Elena. |
| 5 | Sunai | Mulțumesc, doamnă Dumitru. Și numele complet al fetiței? |
| 6 | Apelant | Dumitru Sofia Maria. |
| 7 | Sunai | Câți ani are Sofia? |
| 8 | Apelant | Are 4 ani și jumătate. S-a născut pe 15 mai 2022. |
| 9 | Sunai | Am găsit fișa ei în sistem. Numărul de telefon de pe care ne sunați acum, 0745 123 456, este cel bun pentru a vă trimite confirmarea? |
| 10 | Apelant | Da, corect. |
| 11 | Sunai | Vă mulțumesc. Îmi puteți descrie pe scurt simptomele? Pe lângă febră, mai are și altceva? |
| 12 | Apelant | Are febră 38,5, tușește puțin și spune că o doare gâtul. Nu vrea să mănânce prea mult, dar bea apă. |
| 13 | Sunai | Am notat: febră 38,5 de două zile, tuse ușoară, durere în gât, apetit scăzut, hidratare bună. A luat vreun medicament până acum? |
| 14 | Apelant | I-am dat Nurofen pentru copii ieri seară și azi dimineață. Febra a scăzut puțin, dar apoi a crescut la loc. |
| 15 | Sunai | Am înțeles. Vă întreb pentru triaj: are dificultăți de respirație, erupții pe piele, vărsături repetate sau este neobisnuit de somnolentă? |
| 16 | Apelant | Nu, nu are nimic din toate astea. E un pic mofturoasă, dar se joacă. |
| 17 | Sunai | Vă mulțumesc pentru informații. Din cele descrise, situația nu pare a fi o urgență medicală, dar necesită evaluare pediatrică în scurt timp. Vă pot oferi astăzi la ora 17:30 la doctorul pediatru Ana Marinescu, sau mâine dimineață la ora 9:00 la doctorul pediatru Mihai Georgescu. Care variantă preferați? |
| 18 | Apelant | Astăzi la 17:30 ar fi ideal, să nu mai stăm cu grija până mâine. |
| 19 | Sunai | Perfect. Rezerv astăzi, 28 noiembrie, ora 17:30, consultație pediatrie, doctor Ana Marinescu, pentru Sofia Dumitru. Consultația va fi la sediul din Bulevardul Unirii 45, etajul 2, secția Pediatrie. Doriți să adăugăm și un test rapid streptococ, având în vedere durerea de gât? Durează 10 minute și se poate face în aceeași vizită. |
| 20 | Apelant | Da, cred că ar fi bine. Cât costă? |
| 21 | Sunai | Consultația pediatrică este 300 de lei, iar testul rapid streptococ este 150 de lei. Totalul estimativ este 450 de lei. |
| 22 | Apelant | Bine, facem așa. |
| 23 | Sunai | Am notat. Veți achita personal sau prin asigurare? |
| 24 | Apelant | Personal, cu cardul. |
| 25 | Sunai | Perfect. Vă rog să aduceți carnetul de sănătate al Sofiei și cartea dumneavoastră de identitate. De asemenea, vă rog să ajungeți cu 10 minute mai devreme. Vă trimit acum un SMS de confirmare cu toate detaliile și cu linkul pentru formularul de consimțământ parental, pe care îl puteți completa online ca să economisiți timp la recepție. |
| 26 | Apelant | Super, mulțumesc. Mai am o întrebare: pot să vin cu soțul meu și cu băiețelul cel mic? Are 1 an. |
| 27 | Sunai | Desigur, puteți veni cu familia. Vă rugăm doar ca în cabinet să intre un singur părinte cu Sofia, pentru confortul ei și al medicului. În sala de așteptare există spațiu pentru familie. |
| 28 | Apelant | Bine, am înțeles. |
| 29 | Sunai | Recapitulăm: astăzi, 28 noiembrie, ora 17:30, doctor Ana Marinescu, pediatrie, pentru Sofia Dumitru, consultație plus test rapid streptococ. Dacă febra crește peste 39,5, dacă apare dificultate de respirare sau dacă Sofia devine apatică, vă rog sunați imediat la 112 sau mergeți la Unitatea de Primiri Urgente. Vă așteptăm la ora 17:30. O zi bună și la revedere! |

### Rezultatul structurat (JSON)

```json
{
  "intent": "patient_new",
  "updated_slots": {
    "patient_name": "Dumitru Elena",
    "patient_phone": "0745 123 456",
    "department": "pediatrie",
    "doctor": "Dr. Ana Marinescu",
    "appointment_date": "2026-11-28",
    "appointment_time": "17:30",
    "reason": "Consultație pediatrie pentru copil cu febră",
    "symptoms": "febră 38,5 de două zile, tuse ușoară, durere în gât, apetit scăzut, hidratare bună",
    "current_medications": "Nurofen pentru copii",
    "triage_assessment": "Nicio dificultate de respirație, nicio erupție, nici vărsături, nicio somnolenta neobișnuită — nu este urgență medicală",
    "dependent_name": "Dumitru Sofia Maria",
    "dependent_dob": "2022-05-15",
    "parent_relationship": "mama",
    "parental_consent": "formular online trimis prin SMS",
    "payment_method": "personal, cu cardul",
    "services_added": ["test rapid streptococ"],
    "estimated_total": "450 lei",
    "arrival_instructions": "Ajourgeti-vă cu 10 minute mai devreme",
    "documents_to_bring": "carnetul de sănătate al copilului, cartea de identitate a părintelui"
  },
  "next_missing_slot": null,
  "spoken_reply_ro": "Recapitulăm: astăzi, 28 noiembrie, ora 17:30, doctor Ana Marinescu, pediatrie, pentru Sofia Dumitru, consultație plus test rapid streptococ. Dacă febra crește peste 39,5, dacă apare dificultate de respirare sau dacă Sofia devine apatică, vă rog sunați imediat la 112 sau mergeți la Unitatea de Primiri Urgente. Vă așteptăm la ora 17:30. O zi bună și la revedere!"
}
```

---

## 12. Capacitati complete — Resume pentru client

| Capacitate | Detaliu |
|------------|---------|
| Programari consultatii | Toate departamentele: cardiologie, neurologie, pediatrie, obstetrică-ginecologie, medicina de familie |
| Pacienti noi | Colectare completa a sloturilor: nume, telefon, email, data nasterii, departament, medic, data, ora, motiv, asigurare, companie de asigurare, preautorizare, simptome, medicamente, plata, servicii suplimentare, total estimativ, instructiuni plecare, documente de adus |
| Pacienti eliberati | Verificare identitate (nume, data nasterii, CNP ultimbele 4 cifre, telefon) si redirecționare catre echipa medicală |
| Urgențe 24/7 | Redirecționare inmediata catre Serviciul de Urgențe / 112 pentru simptome critice |
| Rezultate analize | Identificare pacient (nume, data nasterii, CNP), verificare stadiu rezultate, livrare pe email PDF protejat cu parola, citire valori principale, notificare automata SMS/email pentru rezultate pendente |
| Triaj pediatric | Intrebari de triaj (dificultate respirare, eruptii, varsaturi, somnolenta), orientare catre consultatie pediatrie sau urgente, instructiuni de actiune pentru febra peste 39,5 |
| Furnizori / Distributori | Colectare detalii companie, contact, email, produse, motiv -> echipa de achizitii |
| Institutii terț | Asigurari, legale, autoritati -> echipa corespunzatoare |
| Numar gresit | Inchidere politica, fara calificare |
| Apelanti generali | Explicare capacitati spital + redirecționare |
| Livrari mancare / curieri | Redirecționare catre receptie / bucatarie |
| Consent GDPR | Colectare consentiment explicit pentru date medicale (categoria speciala), export date, stergere sesiune (right to be forgotten), DPO contact, notificare incalcare 72 de ore |
| Preturi si decontari | Preturi concrete pentru consultatii, EKG, ecografie, test rapid streptococ, pachete; discutare costuri in apel; decontare cu asigurari private (Allianz etc.) |
| Acuratete date | Alfabet romanesc (prenume), normalizare pronuntie email, confirmare doar cand nu este clar, zero guessing |
| Copii / Minori | Programare pentru dependenti, numele si data nasterii copilului, relatia parinte-copil, consimțământ parental, formular online |

---

**Generat pentru:** Spitalul Privat Sfânta Maria — Demo Sunai AI Receptionist  
**Data:** 28 noiembrie 2026  
**Versiune:** 1.0
