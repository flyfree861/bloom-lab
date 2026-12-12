# Bloom Lab — guida

Web app per calcolare il costo dei prodotti fatti a mano, proporre i prezzi di vendita, organizzare gli ordini per priorità e dosare le miscele (gesso, resina, Jesmonite, cera di soia).

Funziona da computer e da telefono, si può installare come un'app e **funziona anche senza internet**: i dati restano salvati sul dispositivo e si sincronizzano da soli con Firebase quando torna la connessione.

---

## 1. Provarla subito (modalità demo)

Finché non configuri Firebase, l'app parte in **modalità demo** con dati di esempio salvati solo nel browser.
Per aprirla in locale serve un piccolo server, perché il doppio clic su `index.html` non basta:

```bash
cd bloom-lab
npx serve public        # oppure: python3 -m http.server -d public 8000
```

Poi apri l'indirizzo che compare (es. http://localhost:3000).

---

## 2. Configurare Firebase (una volta sola, circa 15 minuti)

Il piano gratuito di Firebase (Spark) è più che sufficiente per un laboratorio.

### a) Crea il progetto
1. Vai su https://console.firebase.google.com e premi **Crea un progetto**.
2. Nome: `bloom-lab` (o quello che preferisci). Google Analytics non serve.

### b) Registra l'app web
1. Nella pagina del progetto premi l'icona **`</>`** (Web).
2. Nome app: `Bloom Lab`. Spunta **"Configura anche Firebase Hosting"**.
3. Copia i valori di `firebaseConfig` che ti mostra e incollali in **`public/js/config.js`**.
4. Sempre in `config.js`, scrivi la tua email Google in `OWNER_EMAIL`. Sarai l'amministratrice principale, che non può essere rimossa.

### c) Attiva l'accesso con Google
1. Menu **Build → Authentication → Inizia**.
2. Scheda **Metodo di accesso → Google → Abilita**, scegli la tua email di assistenza e **Salva**.

### d) Crea il database
1. Menu **Build → Firestore Database → Crea database**.
2. Località: scegli una località europea (es. `eur3` oppure `europe-west8` Milano).
3. Avvia in **modalità produzione**: le regole giuste le carichiamo al passo successivo.

### e) Carica le regole di sicurezza
1. Apri il file **`firestore.rules`** e sostituisci `tua-email@gmail.com` con la tua email (la stessa di `config.js`).
2. In Firebase vai su **Firestore Database → scheda Regole**, cancella tutto, incolla il contenuto del file e premi **Pubblica**.

> Ogni volta che modifichi `firestore.rules` ripeti questo passaggio: GitHub pubblica l'app, non le regole.

### f) Metti il progetto su GitHub
**Senza programmi da installare (dal sito):**
1. Su https://github.com premi **New repository**. Nome: `bloom-lab`. Può essere **Public** o **Private**: GitHub Pages sui repository privati richiede un piano a pagamento.
2. Nella pagina del repository vuoto premi **uploading an existing file**.
3. Trascina **il contenuto** della cartella `bloom-lab`, cioè le cartelle `public` e `.github` e i file. Non trascinare la cartella stessa. Premi **Commit changes**.
   - La cartella `.github` è nascosta: sul Mac premi `Cmd + Shift + .` nel Finder per vederla. Su Windows attiva *Visualizza → Elementi nascosti*.

**Oppure dal terminale (se hai git):**
```bash
cd bloom-lab
git init -b main
git add .
git commit -m "Bloom Lab"
git remote add origin https://github.com/TUO-UTENTE/bloom-lab.git
git push -u origin main
```

### g) Attiva GitHub Pages
1. Nel repository: **Settings → Pages**.
2. In **Source** scegli **GitHub Actions**.
3. Vai nella scheda **Actions**: il flusso "Pubblica su GitHub Pages" parte da solo, dura circa un minuto. Se era partito prima di questo passaggio ed è fallito, aprilo e premi **Re-run all jobs**.
4. L'indirizzo dell'app sarà **https://TUO-UTENTE.github.io/bloom-lab/**

### h) Autorizza l'indirizzo di GitHub in Firebase
Senza questo passaggio l'accesso con Google viene rifiutato.
1. In Firebase: **Authentication → Impostazioni → Domini autorizzati → Aggiungi dominio**.
2. Scrivi `TUO-UTENTE.github.io`, senza `https://` e senza `/bloom-lab`.

Ora apri l'indirizzo e premi **Accedi con Google**.

> **I dati di `config.js` su GitHub sono pubblici?** Sì, e va bene così: la chiave di Firebase identifica il progetto ma non dà accesso ai dati. Quello che protegge i dati sono le regole di sicurezza del passaggio (e), che fanno entrare solo te e le persone che autorizzi.

> Al primo accesso l'app crea da sola le impostazioni e le 4 miscele di partenza.

### i) Installarla sul telefono
- **Android (Chrome):** menu ⋮ → *Aggiungi a schermata Home* / *Installa app*.
- **iPhone (Safari):** tasto Condividi → *Aggiungi alla schermata Home*.

Apri l'app almeno una volta con internet: da quel momento si apre anche offline.

---

## 3. Come si usa

### Materiali
Inserisci ciò che compri **così come lo compri**: "Gesso, 5 kg, 14,90 €". L'app calcola da sola il costo al grammo, al ml, al cm o al pezzo.
- **Densità** (facoltativa): serve solo se compri a peso e usi a volume o viceversa. Ad esempio la resina comprata in kg e misurata in ml. Per l'acqua vale 1.
- **Riutilizzabile**: per gli stampi in silicone. Indica quanti utilizzi dura e il costo viene diviso per ogni pezzo prodotto.
- **Scorta e soglia minima**: sotto la soglia il materiale compare tra gli avvisi nella pagina Priorità.

Unità disponibili: mg, g, hg, kg · gocce, ml, cl, dl, l · mm, cm, m · cm², m² · pezzi, coppie, dozzine.

### Prodotti
Elenca i materiali usati per **un pezzo** (con l'unità che preferisci), i minuti di lavoro e i giorni di asciugatura.
Il pulsante **"Da una miscela"** inserisce in automatico gesso, acqua, pigmento ecc. partendo dal volume dello stampo.

**Costo netto** = materiali + scarto % + manodopera (minuti × tariffa oraria) + imballaggio + altri costi + costi generali %.

**I 4 prezzi di vendita:**
| Prezzo | Come si calcola |
|---|---|
| **Prezzo mio** | lo scrivi tu a mano |
| **Lancio** | costo netto × moltiplicatore di lancio (predefinito ×1,8) |
| **Normale** | costo netto × moltiplicatore normale (predefinito ×2,5) |
| **Con personalizzazione** | costo netto × moltiplicatore (predefinito ×3) + supplemento fisso |

Per ogni prezzo l'app mostra guadagno e margine, e ti avvisa se un prezzo è sotto il costo.
Se cambi il prezzo di un materiale, tutti i prodotti che lo usano si aggiornano da soli.
Da **Prodotti → Listino** stampi o salvi in PDF un listino con i prezzi che scegli.

### Ordini e priorità
Ogni ordine ha prodotto, quantità, data di consegna, cliente, tipo di prezzo e stato:
*Da fare → In lavorazione → In asciugatura → Pronto → Consegnato*.

L'app calcola **entro quando iniziare**:

> data di consegna − giorni di lavoro − giorni di asciugatura − giorni di margine

I giorni di lavoro sono minuti × quantità, divisi per le ore al giorno che dedichi al laboratorio.

| Priorità | Quando |
|---|---|
| In ritardo | la consegna è già passata |
| Urgente | bisogna iniziare oggi (o andava iniziato) |
| Alta | da iniziare entro 3 giorni |
| Media | entro 7 giorni |
| Bassa | c'è tempo |

Quando un ordine passa a **In lavorazione**, i materiali vengono scalati dal magazzino una sola volta. Puoi disattivarlo in Impostazioni.

### Miscele
Scegli la miscela, inserisci il **volume dello stampo** (o il peso che vuoi ottenere), il numero di pezzi e un margine extra. L'app ti dà i grammi di ogni componente e le gocce di colorante.

**Trucco per misurare lo stampo:** riempilo d'acqua e pesa l'acqua. 1 g d'acqua corrisponde a 1 ml.

Le proporzioni di partenza sono **indicative**: controlla la scheda tecnica dei tuoi prodotti e correggile da **Impostazioni → Miscele e proporzioni**. Da lì puoi anche crearne di nuove.
- **Componenti base**: si dividono per parti (es. Gesso 100 : Acqua 70).
- **Additivi**: coloranti, pigmenti, profumi, espressi come % del peso delle componenti base. Puoi mostrarli in g, ml o gocce (1 goccia ≈ 0,05 ml).
- Collegando ogni componente a un materiale, l'app calcola anche il costo della miscela.

| Miscela di partenza | Rapporto | Note |
|---|---|---|
| Gesso ceramico | 100 gesso : 70 acqua, in peso | pigmento 1,5% |
| Resina epossidica | A 1 : B 1, in volume | molto variabile: imposta quello della tua resina |
| Jesmonite AC100 | 2,5 polvere : 1 liquido, in peso | pigmento 1% |
| Cera di soia | peso cera = volume × 0,86 | colorante liquido a gocce |

### Account e accessi
Si entra solo con Google, quindi email e password sono quelle dell'account Google.
In **Account → Chi può entrare** autorizzi un'email e scegli il ruolo:
- **Collaboratore**: gestisce ordini, prodotti e materiali.
- **Amministratore**: in più modifica impostazioni e miscele, elimina dati e gestisce gli accessi.

Chi non è autorizzato vede un messaggio e non può leggere nessun dato. Questo controllo è garantito anche dalle regole di sicurezza di Firebase.

### Backup
**Impostazioni → Dati → Scarica un backup** salva tutto in un file JSON.

---

## 4. Struttura dei file

```
bloom-lab/
├── .github/workflows/pages.yml   pubblicazione automatica su GitHub Pages
├── firebase.json          configurazione Firebase Hosting (alternativa)
├── firestore.rules        regole di sicurezza (inserisci la tua email)
└── public/                l'app
    ├── index.html
    ├── manifest.webmanifest, sw.js   installazione e funzionamento offline
    ├── css/style.css
    └── js/
        ├── config.js      ← i tuoi dati Firebase e la tua email
        ├── defaults.js    impostazioni e miscele di partenza
        ├── calc.js        tutti i calcoli (costi, prezzi, priorità, miscele)
        ├── units.js       unità di misura e conversioni
        ├── store.js       Firebase (accesso Google, database, offline)
        └── v-*.js         le schermate
```

## 5. Aggiornare l'app

Modifica i file direttamente su GitHub (icona ✏️ su ogni file) oppure ricaricali. Ogni modifica al ramo `main` ripubblica l'app in automatico in circa un minuto. Sul telefono, chiudi e riapri l'app per vedere la nuova versione.

**Alternativa:** puoi pubblicare anche con Firebase Hosting (`npm install -g firebase-tools`, `firebase login`, `firebase use --add`, `firebase deploy`). Il file `firebase.json` è già pronto. In quel caso le regole vengono caricate insieme all'app.
