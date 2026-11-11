# StageMap MCP

Aggiornamento oggetti 3D: il server ora espone anche `stagemap_add_objects`, `stagemap_update_objects`, `stagemap_remove_objects` e `stagemap_add_dj_booth`, per un totale di 20 strumenti. I dettagli sono in **../OGGETTI_3D.md**. Ricollega un client già avviato per caricare i quattro strumenti nuovi.

Server MCP locale con trasporto **stdio**, SDK ufficiale `@modelcontextprotocol/sdk` e 16 strumenti. È già registrato in Codex con il nome **stagemap** su questo Mac.

## Utilizzo

1. Apri **Avvia StageMap.command** e lascia StageMap aperto nel browser.
2. In basso appare **MCP · pronto**; dopo una chiamata dell’AI appare **MCP · AI connessa**.
3. Se Codex non mostra ancora i nuovi strumenti, riavvia Codex per ricaricare i server MCP configurati. Non serve riavviare Resolume.

Puoi chiedere, per esempio:

- «Leggi il palco attuale e dimmi misure e sorgenti degli schermi.»
- «Sposta il gruppo MURO di mezzo metro verso sinistra senza cambiare il mapping.»
- «Rinomina PALCHETTI in Pedane.»
- «Mostrami l’anteprima 3D attuale.»
- «Affianca nella sorgente i ritagli dei cinque schermi del gruppo MURO.»

Con più schede aperte, una sola è collegata all’AI. Nelle altre appare **MCP · collega qui**: cliccalo per scegliere esplicitamente la scheda da controllare. Per applicare modifiche, termina prima l’eventuale trascinamento o modifica di un campo.

## Strumenti

| Nome | Funzione |
| --- | --- |
| `stagemap_get_project` | Progetto, ID, revisione, selezione, stato del browser |
| `stagemap_list_ndi_sources` | Sorgenti NDI effettivamente rilevate |
| `stagemap_apply_changes` | Più operazioni in un batch atomico |
| `stagemap_update_screens` | Proprietà fisiche, assegnazioni e ritagli parziali |
| `stagemap_add_screens` | Nuovi schermi con specifiche personalizzate |
| `stagemap_remove_screens` | Rimozione annullabile di schermi |
| `stagemap_translate_screens` | Traslazione con distanze e mapping conservati |
| `stagemap_group_screens` | Creazione di un gruppo |
| `stagemap_rename_group` | Rinomina di tutti i membri di un gruppo |
| `stagemap_pack_mapping` | Affiancamento dei ritagli nella sorgente |
| `stagemap_add_ndi_source` | Aggiunta di una sorgente NDI rilevata |
| `stagemap_set_view` | Camera frontale/prospettiva e selezione |
| `stagemap_capture_preview` | Immagine PNG della sola vista 3D |
| `stagemap_backup_project` | Copia JSON del progetto live |
| `stagemap_undo` | Annullamento dell’ultima modifica |
| `stagemap_redo` | Ripetizione della modifica annullata |

La risorsa `stagemap://project` restituisce lo stesso stato di progetto leggibile.

## Comportamento delle modifiche

La scheda del browser è proprietaria del progetto. Il server non sostituisce automaticamente il suo progetto con una copia salvata su disco. Il collegamento pubblica una fotografia aggiornata del progetto e recapita i comandi alla scheda attiva.

Prima di modificare, il client legge `stagemap_get_project` e usa il valore `snapshot.revision` come `expected_revision`. Se nel frattempo cambi qualcosa, il comando viene rifiutato: il client deve rileggere. Una copia non collegata è marcata `snapshot_is_live: false` e non accetta modifiche.

Ogni batch viene validato integralmente prima di applicarlo, crea una copia di sicurezza e occupa un solo passo nell’annullamento normale di StageMap. Il browser salva prima di confermare il risultato al client. Un comando scaduto prima della consegna non viene eseguito. Se la conferma manca dopo la consegna, il server segnala un esito incerto: leggere il progetto prima di ripetere l’operazione.

Le copie sono in `data/backups/`; `data/live-project.json` conserva l’ultima fotografia ricevuta. Questi file sono esterni alla cartella web pubblica. Il progetto mantiene anche il salvataggio originale nel browser.

Il server ascolta solo su `127.0.0.1`. Le richieste di controllo richiedono un token locale in `data/mcp-token`, creato con permessi riservati all’utente. Il token non viene trasmesso al modello né incluso nei risultati MCP. Le richieste del browser vengono verificate rispetto alla stessa origine; non è abilitato l’accesso da siti esterni. Il protocollo non offre accesso alla shell o esecuzione di codice arbitrario.

La cattura visualizza esclusivamente il contenuto del visualizer, inclusi i video NDI assegnati; non acquisisce altre finestre del Mac. Questo MCP controlla StageMap: non invia comandi a Resolume.

## Avvio e configurazione manuale

Nel progetto, `npm run mcp` avvia il server stdio. Codex lo avvia automaticamente quando gli strumenti vengono caricati; StageMap deve essere già attivo.

Per registrare il server in Codex, esegui dalla radice del repository:

```sh
npm run mcp:register
```

La registrazione è in `~/.codex/config.toml`, sezione `mcp_servers.stagemap`. Gli altri server restano invariati. Se sposti la cartella del progetto, esegui di nuovo `node mcp/register.mjs` dalla nuova posizione; il programma aggiorna solo questa registrazione. Per rimuoverla: `codex mcp remove stagemap`.

Variabili facoltative per test e sviluppo:

- `STAGEMAP_URL`: indirizzo del bridge; predefinito `http://127.0.0.1:9010`, limitato a localhost.
- `STAGEMAP_DATA_DIR`: cartella dati del bridge, utile per test isolati.
- `STAGEMAP_DEV_ORIGIN`: da impostare sul bridge quando si usa Vite, per esempio `http://127.0.0.1:5173`. Nel normale avvio non serve.

## Verifica

```sh
npm test
npm run test:bridge
npm run test:mcp
npm run build
```

Il test MCP avvia un bridge isolato e un client dello SDK ufficiale: verifica negoziazione, elenco strumenti, lettura della risorsa, applicazione e conferma delle modifiche, backup, revisioni superate, atomicità e autenticazione. Non tocca il progetto del browser dell’utente.

È stato verificato anche il collegamento sul palco reale con 12 schermi: lettura MCP, aggiornamento senza variazione del valore, annullamento, cattura PNG e backup. Il confronto con l’esportazione precedente all’integrazione conferma che il progetto è rimasto identico.

Riferimento: [SDK MCP ufficiale — server e trasporto stdio](https://ts.sdk.modelcontextprotocol.io/server).
