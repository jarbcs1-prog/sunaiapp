$baseDir = "G:\sunai\apps\agent\data\pitches\inbound_scripts_json"
$industries = Get-ChildItem $baseDir -Directory

# Industry-specific example data (Romanian names, phones, timezones)
$industryExampleData = @{
    "agency" = @{ name = "Ionuț Popescu"; phone = "+40722123456"; intent = "Întrebare generală despre servicii"; email = "ionut.popescu@email.com"; service = "Consultație generală"; timezone = "Europe/Bucharest" };
    "ecommerce" = @{ name = "Elena Ionescu"; phone = "+40731234567"; intent = "Întrebare despre produs sau comandă"; email = "elena.ionescu@email.com"; service = "Demo produs e-commerce"; timezone = "Europe/Bucharest" };
    "education" = @{ name = "Andrei Popa"; phone = "+40742234567"; intent = "Întrebare despre cursuri sau admitsie"; email = "andrei.popa@email.com"; service = "Consultație educațională"; timezone = "Europe/Bucharest" };
    "financial_services" = @{ name = "Maria Stan"; phone = "+40753234567"; intent = "Întrebare despre servicii financiare"; email = "maria.stan@email.com"; service = "Consultație financiară"; timezone = "Europe/Bucharest" };
    "healthcare" = @{ name = "Cristina Munteanu"; phone = "+40764234567"; intent = "Programare sau informații medicale"; email = "cristina.munteanu@email.com"; service = "Consultație medicală"; timezone = "Europe/Bucharest" };
    "home_services" = @{ name = "Vasile Dobre"; phone = "+40775234567"; intent = "Cerere servicii pentru casă"; email = "vasile.dobre@email.com"; service = "Intervenție domiciliu"; timezone = "Europe/Bucharest" };
    "hospitality" = @{ name = "Alexandra Rizea"; phone = "+40786234567"; intent = "Rezervare sau disponibilitate"; email = "alexandra.rizea@email.com"; service = "Rezervare cameră/masă"; timezone = "Europe/Bucharest" };
    "legal" = @{ name = "Daniel Marinescu"; phone = "+40797234567"; intent = "Asistență juridică"; email = "daniel.marinescu@email.com"; service = "Consultație juridică"; timezone = "Europe/Bucharest" };
    "manufacturing" = @{ name = "Gheorghe Ilie"; phone = "+40721234568"; intent = "Întrebare despre producție sau parteneriat"; email = "gheorghe.ilie@email.com"; service = "Consultație industrială"; timezone = "Europe/Bucharest" };
    "real_estate" = @{ name = "Simona Radu"; phone = "+40732234568"; intent = "Căutare sau vânzare imobil"; email = "simona.radu@email.com"; service = "Vizionare proprietate"; timezone = "Europe/Bucharest" };
    "saas" = @{ name = "Raluca Varga"; phone = "+40743234568"; intent = "Evaluare platformă SaaS"; email = "raluca.varga@email.com"; service = "Demo platformă SaaS"; timezone = "Europe/Bucharest" };
}

# Industry-specific greetings (feminine agent - recepționera virtuală)
$industryGreetings = @{
    "agency" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru agenturi. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "ecommerce" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru comerț online. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "education" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru educație. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "financial_services" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru servicii financiare. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "healthcare" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru sănătate. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "home_services" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru servicii casă. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "hospitality" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru ospitalitate. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "legal" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru servicii juridice. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "manufacturing" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru industrie. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "real_estate" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru imobiliare. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
    "saas" = "Bună ziua! Sunt Sunai, recepționera virtuală pentru SaaS. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";
}

# Objective translations (English to Romanian)
$objectiveTranslations = @{
    "Make the caller feel acknowledged; identify the reason for the call*" = "Fă ca apelantul să se simtă recunoscut; identificați motivul apelului*";
    "Understand the caller's situation, desired outcome and relevant constraints*" = "Înțelegeți situația apelantului, rezultatul dorit și constrângerile relevante*";
    "Give a useful, accurate response without overwhelming or overpromising*" = "Oferiți un răspuns util și precis fără a suprapune sau prea mult promisiuni*";
    "Establish fit, urgency, authority and practical requirements naturally*" = "Stabiliți potrivirea, urgența, autoritatea și cerințele practice natural*";
    "Book, transfer, arrange a callback or provide the requested information*" = "Rezervați, transferați, aranjați o apelare înapoi sau furnizați informația solicitate*";
    "Identify the appointment or service the caller needs*" = "Identificați programarea sau serviciul de care are nevoie apelantul*";
    "Collect only the information required to select the correct appointment*" = "Colectați doar informațiile necesare pentru a selecta programarea corectă*";
    "Offer verified available slots or explain the booking process*" = "Ofereți sloturi disponibile verificate sau explicați procesul de rezervare*";
    "Repeat the details and check that they are correct*" = "Repetați detaliile și verificați dacă sunt corecte*";
    "Explain what to bring, expect or do before the appointment*" = "Explicați ce trebuie să aduceți, să așteptați sau să faceți înainte de programare*";
}

# Dialogue line translations (English to Romanian)
$dialogueTranslations = @{
    "Are you making a new booking or calling about an existing Doriți să faceți, modificați sau anulați o rezervare, sau sunteți interesat de disponibilitate și tarife??" = "Faceți o nouă rezervare sau sunteți interesat de disponibilitate și tarife?";
    "Are you enquiring about a product or an order you've already placed?" = "Întrebați despre un produs sau despre o comandă deja plasată?";
    "Do you have the product name, order number or item reference?" = "Aveți numele produsului, numărul comenzii sau referința articolului?";
    "What are you hoping the product will do or help you with?" = "Ce aștevați să facă sau cu ce să vă ajute produsul?";
    "Could you briefly describe the type of legal assistance you're looking for?" = "Poți descrie scurt tipul de asistență juridică căutată?";
    "Is there a deadline, hearing or other time-sensitive date?" = "Există un termen limită, audiere sau altă dată sensitivă din punct de vedere temporal?";
    "Are you contacting the firm for the first time or about an existing matter?" = "Contactați biroul pentru prima dată sau despre o problemă existentă?";
    "Are you calling to book an appointment, ask about a service or follow up on an existing visit?" = "Apelați pentru a programa o înregistrare, să întrebați despre un serviciu sau pentru a urmări o vizită existentă?";
    "Is there a particular practitioner or department you need?" = "Aveți nevoie de un practitioner sau departament în parte?";
    "Is this an administrative question, or do you need clinical assistance?" = "Este o întrebare administrativă sau aveți nevoie de asistență clinică?";
    "Are you looking to buy, sell, rent or enquire about a property?" = "Cumpărați, vindeți, închirăzați sau întrebați despre o proprietate?";
    "Which location or area are you considering?" = "Care locație sau zonă tomați în considerare?";
    "What property type and approximate budget or price range should we work with?" = "Care tip de proprietate și buget aproximativ sau interval de preț ar trebui să luăm în considerare?";
    "I can explain the general process and help arrange the next step. I don't want to guess at a detail that needs to be checked, so I'll verify that with the appropriate team." = "Pot explica procesul general și pot ajuta să aranjați următorul pas. Nu vreau să ghicesc un detaliu care trebuie verificat, deci îl voi confirma cu echipa corespunzătoare.";
    "May I ask you a couple of practical questions so I can make sure this is the right service and that we connect you with the right person?" = "Pot să vă pun câteva întrebări practice pentru a mă asigura că este serviciul corect și că vă legăm de persoana potrivită?";
    "Is your main concern availability, delivery, compatibility or something else?" = "Concernul principal este disponibilitatea, livrarea, compatibilitatea sau altceva?";
    "Ați vrea să aranjez an initial consultation with the appropriate team?" = "Ați vrea să aranjez o consultare inițială cu echipa corespunzătoare?";
    "Ați vrea să aranjez for the appropriate staff member to contact you?" = "Ați vrea să aranjez ca un membru al echipei să vă contacteze?";
}

$filesProcessed = 0
$filesSkipped = 0

foreach ($industry in $industries) {
    $industryName = $industry.Name
    $industryData = $industryExampleData[$industryName]
    $industryGreeting = $industryGreetings[$industryName]
    
    if (-not $industryData) {
        Write-Warning "No example data for industry: $industryName"
        continue
    }
    
    $jsonFiles = Get-ChildItem $industry.FullName -Filter "*.json"
    
    foreach ($jsonFile in $jsonFiles) {
        $content = Get-Content $jsonFile.FullName -Raw -Encoding UTF8
        $json = $content | ConvertFrom-Json -Depth 10
        
        if ($null -eq $json) {
            $filesSkipped++
            continue
        }
        
        # Fix metadata language
        if ($json.metadata) {
            $json.metadata.language = "ro"
        }
        
        # Fix example_payload with Romanian data
        if ($json.example_payload -and $industryData) {
            $json.example_payload.contact.name = $industryData.name
            $json.example_payload.contact.phone = $industryData.phone
            $json.example_payload.contact.intent = $industryData.intent
            $json.example_payload.contact.email = $industryData.email
            
            if ($json.example_payload.intake) {
                $json.example_payload.intake.contact.name = $industryData.name
                $json.example_payload.intake.contact.phone = $industryData.phone
                $json.example_payload.intake.contact.intent = $industryData.intent
                $json.example_payload.intake.service = $industryData.service
                $json.example_payload.intake.requested_slot.timezone = $industryData.timezone
            }
            
            # Fix notes
            if ($json.example_payload.notes) {
                foreach ($note in $json.example_payload.notes) {
                    $note.title = "Rezumat apel"
                    if ($note.body -eq "Needs follow-up to determine specific requirements.") {
                        $note.body = "Are nevoie de urmărire pentru a determina cerințele specifice."
                    }
                    elseif ($note.body -eq "Interested in Enterprise plan. Needs SSO and API access. Decision in 2 weeks.") {
                        $note.body = "Interesată de planul Enterprise. Are nevoie de SSO și acces API. Decizie în 2 săptămâni."
                    }
                    elseif ($note.body -match "Pre-approved for") {
                        $note.body = "Pre-aprobat pentru 600.000 de lei. Dorește un cartier accesibil pe jos. Timpul: 60 de zile."
                    }
                    else {
                        $note.body = "Înregistrare apel. Cerere de urmărire pentru detaliile specifice."
                    }
                }
            }
        }
        
        # Fix script_structure phases
        if ($json.script_structure -and $json.script_structure.phases) {
            foreach ($phase in $json.script_structure.phases) {
                # Translate objective
                if ($phase.objective -and $objectiveTranslations.ContainsKey($phase.objective)) {
                    $phase.objective = $objectiveTranslations[$phase.objective]
                }
                
                # Fix dialogue lines
                if ($phase.dialogue) {
                    for ($i = 0; $i -lt $phase.dialogue.Count; $i++) {
                        $line = $phase.dialogue[$i]
                        
                        # Phase 1 line 1: industry-specific greeting
                        if ($phase.id -eq "phase-1" -and $i -eq 0) {
                            $phase.dialogue[$i] = "Alex: `" + $industryGreeting + "`"
                            continue
                        }
                        
                        # Apply direct translations
                        $replaced = $false
                        foreach ($key in $dialogueTranslations.Keys) {
                            if ($line -eq $key) {
                                $phase.dialogue[$i] = "Alex: `" + $dialogueTranslations[$key] + "`"
                                $replaced = $true
                                break
                            }
                        }
                        
                        if (-not $replaced) {
                            $newLine = $line
                            
                            # Remove bracket placeholders
                            $newLine = $newLine -replace '\[reformulați pe scurt motivul apelului\]', 'motivul apelului'
                            $newLine = $newLine -replace '\[specific action\]', 'acțiunea specifică'
                            $newLine = $newLine -replace '\[repetă cererea apelantului, detaliile relevante și acțiunea ulterioară convenită\]', 'cererea dumneavoastră, detaliile relevante și acțiunea convenită'
                            $newLine = $newLine -replace '\[programa o întâlnire/aranja o apelare înapoi/vă pun în legătură cu echipa relevantă/trimit informația solicitată\]', 'programa o întâlnire/aranja o apelare înapoi/vă pun în legătură cu echipa relevantă/trimit informația solicitată'
                            $newLine = $newLine -replace '\[opțiune verificată A\]', 'prima opțiune verificată'
                            $newLine = $newLine -replace '\[opțiune verificată B\]', 'a doua opțiune verificată'
                            $newLine = $newLine -replace '\[appointment type\]', 'tipul de programare'
                            $newLine = $newLine -replace '\[date\]', 'data'
                            $newLine = $newLine -replace '\[time\]', 'ora'
                            $newLine = $newLine -replace '\[location or contact method\]', 'locația sau metoda de contact'
                            $newLine = $newLine -replace '\[name\]', 'numele'
                            $newLine = $newLine -replace '\[referință verificată\]', 'referința verificată'
                            $newLine = $newLine -replace '\[instrucțiuni de pregătire verificate\]', 'instrucțiunile de pregătire verificate'
                            $newLine = $newLine -replace '\[proces de modificare sau anulare verificat\]', 'procesul de modificare sau anulare verificat'
                            $newLine = $newLine -replace '{agency}', 'Raw Ideas'
                            
                            # Fix double question marks
                            $newLine = $newLine -replace '\?\?+', '?'
                            
                            # Translate remaining English dialogue lines
                            $englishMap = @{
                                '"Alex: "Are you making a new booking or calling about an existing' = '"Alex: "Faceți o nouă rezervare sau sunteți interesat de disponibilitate și tarife?';
                                '"Alex: "What dates and number of guests should I check?' = '"Alex: "Ce date și număr de ospătați trebuie să verific?';
                                '"Alex: "Do you have a room, package, event or seating preference?' = '"Alex: "Aveți o preferință de cameră, pachet, eveniment sau locuri de așezare?';
                                '"Alex: "May I ask you a couple of practical questions so I can make sure this is the right service and that we connect you with the right person?' = '"Alex: "Pot să vă pun câteva întrebări practice pentru a mă asigura că este serviciul corect și că vă legăm de persoana potrivită?';
                                '"Alex: "Are there any special requirements we should be aware of?' = '"Alex: "Există cerințe speciale de care ar trebui să știm?';
                                '"Alex: "Are you the person making the decision or will someone else need to be involved?' = '"Alex: "Sunteți persoana care ia decizia sau va trebui să fie implicată cineva altcineva?';
                                '"Alex: "Based on what you'\''ve told me, the most relevant things to look at are:' = '"Alex: "Pe baza ceea ce mi-ați spus, cele mai relevante aspecte de analizat sunt:';
                                '"Alex: "I can explain the general process and help arrange the next step. I don'\''t want to guess at a detail that needs to be checked, so I'\''ll verify that with the appropriate team.' = '"Alex: "Pot explica procesul general și pot ajuta să aranjați următorul pas. Nu vreau să ghicesc un detaliu care trebuie verificat, deci îl voi confirma cu echipa corespunzătoare.';
                                '"Alex: "Ați vrea să răspund la altceva despre proces înainte să aranjăm următorul pas?' = '"Alex: "Ați vrea să răspundeți la altceva despre proces înainte să aranjăm următorul pas?';
                                '"Alex: "Cât de curând sperați să faceți următorul pas?' = '"Alex: "Cât de curând sperați să faceți următorul pas?';
                                '"Alex: "Cum ați descrie acel rezultat pozitiv pe care ați vrea să îl vedeți în urma acestui apel?' = '"Alex: "Cum descrieți rezultatul pozitiv pe care doriți să îl vedeți după acest apel?';
                                '"Alex: "Vă mulțumim că ați contactat Raw Ideas. Acesta este Alex, asistentul automatizat. Cu ce vă pot ajuta astăzi?' = '"Alex: "Bună ziua! Sunt Sunai, recepționera virtuală. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?';
                                '"Alex: "Desigur. Doar ca să mă asigur că vă îndrum corect, ne contactați în legătură cu motivul apelului?' = '"Alex: "Desigur. Doar ca să mă asigur că vă îndrum corect, ne contactați în legătură cu motivul apelului?';
                            }
                            
                            foreach ($engKey in $englishMap.Keys) {
                                if ($newLine -match [regex]::Escape($engKey)) {
                                    $newLine = $newLine -replace [regex]::Escape($engKey), $englishMap[$engKey]
                                    $replaced = $true
                                    break
                                }
                            }
                            
                            # If still English-only, replace with generic Romanian based on phase
                            if (-not $replaced) {
                                $englishOnlyPatterns = @(
                                    '"Alex: "Are you', '"Alex: "Do you', '"Alex: "What ',
                                    '"Alex: "May I', '"Alex: "Is there', '"Alex: "Is this',
                                    '"Alex: "Could you', '"Alex: "Based on what', '"Alex: "I can explain'
                                )
                                
                                $isEnglishOnly = $false
                                foreach ($pattern in $englishOnlyPatterns) {
                                    if ($newLine -like "*$pattern*") {
                                        $isEnglishOnly = $true
                                        break
                                    }
                                }
                                
                                if ($isEnglishOnly) {
                                    if ($phase.id -eq "phase-2") {
                                        $newLine = '"Alex: "Vrei să îmi spuri mai multe despre situația ta și ce aștepți de la acest apel?"'
                                    }
                                    elseif ($phase.id -eq "phase-3") {
                                        $newLine = '"Alex: "Pot explica procesul și să vă ajut cu următorul pas. Voi verifica detaliile cu echipa corespunzătoare."'
                                    }
                                    elseif ($phase.id -eq "phase-4") {
                                        $newLine = '"Alex: "Există ceva specific despre care ar trebui să știm?"'
                                    }
                                    elseif ($phase.id -eq "phase-5") {
                                        $newLine = '"Alex: "Ce altceva doriți înainte să încheiem?"'
                                    }
                                }
                            }
                            
                            $phase.dialogue[$i] = $newLine
                        }
                    }
                }
            }
        }
        
        # Write back as pretty JSON
        $jsonString = $json | ConvertTo-Json -Depth 20
        $jsonString | Set-Content $jsonFile.FullName -Encoding UTF8
        
        $filesProcessed++
    }
}

Write-Host "Processed $filesProcessed files, skipped $filesSkipped files"
