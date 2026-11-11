# StageMap

La scheda **Oggetti 3D** aggiunge parallelepipedi, tavoli, CDJ-3000X e DJM-V10 in scala, oltre a una postazione DJ pronta. Puoi spostarli, ruotarli e salvarli insieme al palco. Vedi **OGGETTI_3D.md** per quote, appoggio sul tavolo e controllo MCP.

Visualizer locale per macOS: schermi fisici in 3D e ritagli video in pixel, modificabili indipendentemente.

## Aprire l’app

Doppio clic su **Avvia StageMap.command**. Si apre il browser all’indirizzo **http://127.0.0.1:9010**. Il server resta attivo in background anche se chiudi la finestra di avvio o riavvii Codex. Per fermarlo usa **Ferma StageMap.command**. Dopo un riavvio del Mac, riaprilo con **Avvia StageMap.command**.

Dal repository, il primo avvio scarica le dipendenze e compila l’interfaccia. In quel caso serve Internet. Il runtime NDI già installato sul Mac viene utilizzato senza modificarlo. Il visualizer e i font funzionano localmente.

## Collegare Resolume

1. Apri Resolume e attiva **Output → NDI**. Per uscite separate, usa gli schermi NDI dell’Advanced Output.
2. In StageMap, a sinistra, scegli **Aggiungi sorgente NDI…**. La ricerca può richiedere qualche secondo.
3. Seleziona uno schermo, apri la scheda **Mapping** a destra e scegli **Sorgente assegnata**. Selezionare una sorgente nella lista cambia la vista della mappa; l’assegnazione allo schermo si modifica dalla scheda Mapping.
4. Sposta il rettangolo sulla mappa o inserisci offset e dimensioni in pixel. Il risultato si aggiorna sulla superficie dello schermo nella scena 3D.

Con video NDI attivo le dimensioni native della sorgente vengono rilevate automaticamente. Se macOS chiede l’accesso alla rete locale per il ricevitore Python, consentilo per poter rilevare le sorgenti.

## Importare l’Advanced Output

Apri **Resolume** nella barra superiore, scegli il preset salvato sul Mac e premi **Leggi preset**. Il preset attivo viene indicato automaticamente. Puoi anche usare **Apri XML**. Salva prima in Resolume: le modifiche non salvate nell’Advanced Output non sono disponibili.

Nell’anteprima controlla sorgenti NDI, slice selezionate e schermi di destinazione. StageMap propone le corrispondenze per ID, nome o area nel processore. **Importa nel palco** aggiorna solo sorgente e ritaglio degli schermi associati, mantenendo nomi, gruppi, ingombri, posizione, rotazioni e oggetti 3D. Le uscite virtuali vengono escluse. Gli schermi nuovi hanno ingombri provvisori: imposta metri e risoluzione LED dopo l’importazione.

I ritagli provengono dall’**Output Transformation**, perché il flusso NDI contiene l’uscita già elaborata da Resolume. L’**Input Selection** viene conservata come riferimento nell’ispettore. Slice non rettangolari non sono importabili; eventuali deformazioni del warper vengono segnalate e non sono riprodotte. Il preset originale di Resolume non viene modificato.

Prima di applicare viene salvato un backup locale; **⌘Z** annulla tutta l’importazione. Riaprendo **Resolume** puoi anche usare **Ripristina backup precedente**. L’importazione è manuale e non sincronizza continuamente i due programmi.

## Calcolare le dimensioni dai pannelli LED

Nell’anteprima di importazione Resolume apri **Tipi di pannelli LED** e aggiungi i modelli usati nel progetto. Specifica risoluzione del singolo pannello, dimensioni in millimetri e/o passo in millimetri. Se le misure sono omesse si ricavano da pixel × passo; se sono presenti anche le misure, il passo viene confrontato con quello calcolato, con tolleranza del 2% per le sigle nominali commerciali.

Per ogni slice scegli il tipo e il numero di **colonne** e **righe**. StageMap calcola larghezza e altezza in metri e risoluzione LED totale. I pannelli rettangolari possono essere ruotati di 90°. Per gli schermi già configurati propone i conteggi quando la loro risoluzione LED contiene pannelli interi.

**Output a pixel LED 1:1: ricava pannelli** è una conferma esplicita: usalo solo se il processore mappa i pixel senza riscalarli. Le dimensioni delle slice di Resolume possono essere scalate e non permettono da sole di ricavare i metri. Quando i pixel non contengono pannelli interi, specifica i conteggi reali. Input Selection non viene usata per il calcolo fisico.

Il calcolo riguarda una superficie rettangolare di pannelli adiacenti, senza spazi tra pannelli. Dimensioni e risoluzione cambiano solo sulle slice alle quali assegni un tipo. Centro, rotazioni, nomi, gruppi e ritagli video vengono conservati. I tipi di pannello sono salvati nel progetto e inclusi nell’esportazione JSON; backup e ⌘Z comprendono anche il dimensionamento.

## Muoversi nella scena 3D

- **Mano** nella barra della disposizione fisica: trascina con il tasto sinistro per spostare la vista, anche sopra uno schermo.
- **Spazio + trascina**, tasto destro o centrale: sposta la camera e il suo punto di mira insieme.
- **Rotella / pinch**: avvicina o allontana sul punto del cursore.
- Fai clic nella vista per attivare **WASD** o **frecce**: avanti, indietro, sinistra, destra. **Q/E** abbassano e alzano la camera; **Shift** accelera. Questi tasti non agiscono mentre scrivi nei campi.
- I sei pulsanti dentro la vista permettono gli stessi movimenti senza tastiera. **Inquadra selezione** centra il punto di orbita sugli elementi scelti; **Ripristina camera** torna alla vista iniziale.

La navigazione muove la camera, senza cambiare coordinate o mapping degli schermi. **Sposta selezione** resta il comando separato per modificare gli elementi del palco.

## Navigare la mappa dei pixel

Usa **rotella o pinch** per zoommare sul punto del cursore; **Spazio + trascina**, il tasto centrale/destro o la modalità mano per spostare la vista. La barra della mappa include **+ / −**, **Adatta**, **1:1** e **Inquadra ritagli selezionati**. La percentuale indica la scala rispetto ai pixel della sorgente: 100% equivale a un pixel video per pixel della vista. Zoom e spostamento della vista non modificano il mapping.

## Disporre gli elementi con precisione

Sotto la barra della disposizione fisica trovi allineamento a bordi o centri, distribuzione degli spazi orizzontali/verticali, specchiatura delle posizioni e allineamento alla griglia. La distribuzione richiede almeno tre elementi e conserva gli estremi; tiene conto degli ingombri ruotati. Le operazioni riguardano la selezione e sono annullabili con ⌘Z.

**Aggancia griglia** applica il passo indicato in metri agli spostamenti nella vista 3D, conservando le distanze relative del gruppo. Il lucchetto blocca la posizione degli schermi selezionati: vengono esclusi da trascinamento e allineamento. Le dimensioni e i ritagli restano modificabili.

## Superficie unica del muro

Apri **Schermo unico**, scegli il gruppo **MURO** o una selezione di almeno due schermi e crea la superficie. Scegli una sorgente contenente l’immagine intera, il ritaglio e l’adattamento: riempi mantenendo proporzioni, mostra intero con bande nere, oppure estendi.

Gli schermi devono essere complanari (tolleranza 5 mm) e rivolti nello stesso verso. La superficie rispetta posizione, orientamento e spazi vuoti: un’area di video che cade tra due schermi non viene visualizzata. L’orientamento della superficie segue il primo schermo della selezione. La mappa dei pixel mostra le aree della superficie attiva; si modificano dalla finestra **Schermo unico**.

Le sorgenti e i ritagli singoli originali vengono conservati. Disattivando o rimuovendo la superficie torna il controllo singolo. I palchetti sono inclusi solo se li selezioni esplicitamente. Se modifichi il palco rendendo gli schermi non complanari, compare un avviso e vengono mostrati i ritagli singoli.

Questa funzione simula il mapping nel visualizer. Non modifica il preset Resolume e non ricostruisce un contenuto intero a partire da un’uscita NDI già impacchettata per i processori. Per vedere il muro unico con video reale, assegna il flusso NDI del contenuto completo.

## Tipi di pannello collegati

**Pannelli** gestisce i tipi indipendentemente dall’importazione Resolume. Seleziona uno o più schermi, scegli il tipo, colonne, righe e orientamento e applica. La relazione resta salvata: cambiando le misure del tipo, tutti gli schermi collegati si aggiornano in metri e pixel LED, conservando centro e ritaglio video. La stessa relazione viene salvata dall’importazione.

Per eliminare un tipo in uso, scollega prima gli schermi. La modifica manuale di larghezza, altezza o risoluzione nell’ispettore scollega lo schermo dal tipo, mantenendo il controllo manuale. Per gli schermi importati senza pannelli puoi verificare le quote e premere **Conferma misure e risoluzione**.

## Comporre il palco

- **Fisico**: larghezza e altezza in metri, risoluzione dello schermo, posizione del suo centro X/Y/Z, rotazioni Yaw/Pitch/Roll e gruppo. La griglia misura un metro; Y è l’altezza, Z la profondità.
- **Mapping**: sorgente assegnata e ritaglio X/Y/larghezza/altezza in pixel, con origine nell’angolo superiore sinistro. Il ritaglio riempie lo schermo; mantieni lo stesso rapporto d’aspetto per evitare deformazioni.
- Nella scena 3D trascina per orbitare, usa lo scroll per lo zoom e il tasto destro per spostare la camera. Il pulsante con le quattro frecce abilita il trascinamento degli schermi sul piano XY; per Z usa le proprietà.
- **Shift + clic** seleziona più schermi. **Raggruppa** li riunisce nella lista; clic sul nome del gruppo per selezionarli insieme. La modifica di X/Y/Z trasla tutta la selezione mantenendo le distanze. Le rotazioni si applicano sul centro di ciascuno schermo.
- Per **rinominare un gruppo**, clicca la matita sulla sua riga, oppure fai doppio clic sul nome. Invio o clic fuori conferma; Esc annulla. Il nuovo nome si applica a tutti i membri e si può annullare con ⌘Z. I nomi vuoti o già usati da un altro gruppo vengono rifiutati.
- La freccia accanto al gruppo ne comprime o espande la lista, senza nascondere gli schermi nel palco. L’intestazione **Sorgenti video** comprime il pannello delle sorgenti per lasciare più spazio agli schermi; con almeno otto schermi parte compresso.
- Nella sezione Rotazione, **Pavimento** orienta la superficie video verso l’alto (Pitch −90°, Yaw e Roll 0°); **Verticale** ripristina l’orientamento frontale. Questi comandi conservano posizione, dimensioni e mapping.
- **Affianca** assegna la sorgente visualizzata agli schermi selezionati e ne compatta i ritagli in una riga, secondo l’ordine della lista e le risoluzioni degli schermi. Se necessario li riduce in proporzione per farli entrare nel canvas. Le posizioni fisiche restano invariate.
- La visibilità nasconde uno schermo nella scena 3D, mantenendone il ritaglio sulla mappa.

## Gestire più progetti

Apri **Progetti** nella barra superiore: trovi tutti i palchi salvati in questo browser. Il progetto precedente viene inserito automaticamente nella libreria senza cambiare schermi, gruppi, mapping o oggetti.

- Inserisci un nome e premi **Crea progetto vuoto** per iniziare un nuovo palco con canvas 1920×1080.
- **Duplica** crea una copia indipendente del progetto selezionato nella libreria. Aprila per modificarla.
- **Rinomina** cambia il nome di un progetto; puoi anche modificare il nome di quello aperto nella barra superiore.
- **Apri** passa a un altro palco dopo aver salvato quello corrente. Al riavvio si riapre l’ultimo progetto scelto.
- **Importa progetto da file** e il pulsante **Apri** della barra aggiungono un progetto alla libreria, conservando il precedente.

Ogni progetto ha un salvataggio e un backup pre-importazione Resolume separati. Annulla/Ripeti riguarda il progetto aperto; la cronologia viene azzerata al cambio di progetto. La libreria resta locale a questo browser e indirizzo: usa sempre **http://127.0.0.1:9010**. **Esporta** permette di conservare una copia del progetto anche come file.

## Copie su disco e conflitti

Oltre al browser, StageMap conserva automaticamente copie complete e versionate sotto `data/project-library/`. Lo stato del backup è visibile nella barra inferiore. Le versioni diverse vengono conservate separatamente; salvataggi identici non creano altre copie. Il collegamento riprova ogni 15 secondi quando il server torna disponibile.

In **Progetti → Recupera dal disco** puoi importare una versione come nuovo progetto, senza sostituire quelli esistenti. Anche la schermata di errore iniziale offre il recupero. La libreria su disco è comune ai browser collegati allo stesso server locale.

Una scheda con dati meno recenti non può sovrascrivere un salvataggio successivo: compare un avviso con **Continua in una copia** e **Esporta lavoro attuale**. Nei conflitti viene tentata anche una copia di emergenza su disco. Il file originale resta conservato.

## Formati NDI diversi

Il formato di mapping salvato non viene modificato automaticamente quando una sorgente cambia risoluzione. Un avviso mostra formato ricevuto e formato della mappa. **Adatta in proporzione** cambia esplicitamente il formato e riscalcola i ritagli, con un passo di annullamento. Quando il segnale torna al formato originale senza adattamenti manuali, i ritagli originali sono ancora intatti.

## Salvare

Il progetto viene salvato automaticamente nel browser sul Mac. **Esporta** salva un file `.stagemap.json`; **Apri** lo ricarica. Il salvataggio automatico dipende dal browser e dall’indirizzo: usa sempre lo stesso indirizzo locale ed esporta i progetti che vuoi conservare.

Scorciatoie: **⌘Z** annulla, **⇧⌘Z** ripete, **⌘D** duplica, **⌘S** esporta, **Backspace** elimina la selezione. Durante la modifica dei campi, le scorciatoie di testo restano disponibili.

## Ambito della prima versione

Schermi rettangolari piani, gruppi, più sorgenti NDI e ritagli indipendenti. Nessuna configurazione di processori, porte o cablaggi. Non modifica né controlla il mapping di Resolume.

La ricezione NDI è reale. Il video viene convertito per l’anteprima locale in JPEG SDR, fino a 1280 pixel in larghezza e 25 fps. Fino a quattro sorgenti NDI contemporanee; il numero effettivamente fluido dipende dal carico del Mac e da Resolume. L’anteprima compone la trasparenza NDI sul nero dello schermo, rispettando le dissolvenze. Audio, HDR, sincronismo esatto tra sorgenti, deformazione a quattro angoli e superfici curve sono fuori dall’ambito attuale. L’anteprima serve a valutare proporzioni, disposizione e distribuzione del contenuto, senza simulare la fotometria di un LED reale.

## Controllo diretto tramite MCP

StageMap include un server MCP locale, registrabile in Codex come **stagemap** con `npm run mcp:register`. Consente all’AI di leggere il progetto, modificare schermi e gruppi, regolare i ritagli e ricevere l’anteprima 3D senza usare il mouse. Lascia aperto StageMap: in basso trovi lo stato **MCP · pronto**. Le modifiche AI vengono salvate, hanno un backup e sono annullabili con ⌘Z. Se Codex non ha ancora caricato i nuovi strumenti, riavvialo.

I dettagli e l’elenco degli strumenti sono in **mcp/LEGGIMI.md**.

## Sviluppo e verifica

Il codice dell’interfaccia è in `src/`; il ricevitore locale è in `bridge/server.py`. Richiede Node.js 22.12 o successivo e Python 3.10 o successivo.

```sh
npm ci
npm run build
npm test
```

Per lavorare sull’interfaccia, avvia il ricevitore con `STAGEMAP_DEV_ORIGIN=http://127.0.0.1:5173 npm start`, poi esegui `npm run dev` in un’altra finestra. L’indirizzo di sviluppo è `http://127.0.0.1:5173`.

Verificati: compilazione TypeScript, test di indipendenza delle coordinate e validazione dei file; nel browser, modifica delle proprietà, trascinamento dei ritagli, gruppi, traslazione multipla, annullamento, esportazione/importazione e persistenza. Ricezione NDI verificata con un mittente sintetico locale 640×360 a 30 fps, controllando i pixel del video ricevuto nel browser. La prova di opacità con Resolume ha verificato i livelli 100%, 75%, 50%, 25% e 0% attraverso il bridge NDI.

## Riferimenti

- [Resolume — NDI Inputs and Outputs](https://resolume.com/support/en/NDI_inputs_and_outputs)
- [NDI SDK — ricezione](https://docs.ndi.video/all/developing-with-ndi/sdk/ndi-recv)
- [NDI SDK — ricerca delle sorgenti](https://docs.ndi.video/all/developing-with-ndi/sdk/ndi-find)

Il runtime NDI non viene distribuito con il progetto. I font Barlow Condensed e IBM Plex sono inclusi con le relative licenze OFL in `public/fonts/`.
