<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/stagemap-dark.png">
    <img src="docs/assets/stagemap-light.png" alt="StageMap" width="410">
  </picture>
  <p>
    <strong>Visualizer 3D per palchi LED su macOS</strong><br>
    Disponi gli schermi in metri, mappali in pixel e guarda il segnale NDI di Resolume sul palco.
  </p>
  <p>
    <img src="https://img.shields.io/badge/macOS-locale-202327?style=for-the-badge&logo=apple&logoColor=white" alt="macOS locale">
    <img src="https://img.shields.io/badge/NDI-anteprima-AD3F14?style=for-the-badge" alt="Anteprima NDI">
    <img src="https://img.shields.io/badge/MCP-stdio-202327?style=for-the-badge" alt="MCP su stdio">
  </p>
  <p>
    <a href="#avvio-rapido">Avvio rapido</a> ·
    <a href="#come-funziona">Come funziona</a> ·
    <a href="LEGGIMI.md">Guida operativa</a> ·
    <a href="mcp/LEGGIMI.md">MCP</a>
  </p>
</div>

![Palco dimostrativo di StageMap con cinque schermi LED, postazione DJ e mappa dei ritagli della sorgente video](docs/assets/stagemap-preview.png)

Tre colonne LED possono essere distanti metri sul palco e occupare tre rettangoli adiacenti nell’uscita di Resolume. In StageMap puoi spostare le colonne nella scena 3D e regolare i ritagli nella mappa dei pixel in modo indipendente. Il pattern integrato permette di provare entrambi i passaggi prima di collegare una sorgente video.

---

## Avvio rapido

Su macOS, usa **Node.js 22.12 o successivo** e **Python 3.12** come ambiente di riferimento. Il primo avvio scarica le dipendenze.

```sh
git clone https://github.com/vicco0x/stagemap.git
cd stagemap
./Avvia\ StageMap.command
```

Il launcher apre [StageMap su questo Mac](http://127.0.0.1:9010/). Puoi avviare e fermare il visualizer anche con un doppio clic su **Avvia StageMap.command** e **Ferma StageMap.command**.

1. **Prova il pattern.** Sposta uno schermo in **Disposizione fisica**, poi seleziona lo stesso schermo nella **Mappa dei pixel** per modificarne il ritaglio.
2. **Collega Resolume.** Installa il runtime NDI per macOS, attiva l’uscita NDI in Resolume e aggiungila tra le sorgenti di StageMap. Assegna la sorgente agli schermi da visualizzare.
3. **Importa il mapping.** Salva il preset Advanced Output in Resolume. In StageMap apri **Resolume**, scegli il preset o il file XML e controlla le associazioni prima di applicarle.

[Guida operativa](LEGGIMI.md) · [Documentazione NDI](https://docs.ndi.video/) · [NDI in Resolume](https://resolume.com/support/en/NDI_inputs_and_outputs)

---

## Come funziona

| Area | Cosa puoi fare |
| --- | --- |
| **Disposizione fisica** | Posizionare e orientare schermi in metri, raggrupparli e navigare nella scena 3D. |
| **Mappa dei pixel** | Assegnare sorgenti e ritagli, ingrandire la mappa e affiancare più ritagli mantenendo la disposizione del palco. |
| **Cabinet LED** | Definire passo, misure e risoluzione nativa dei pannelli e comporre schermi da cabinet. |
| **Schermo unico** | Distribuire la stessa immagine su più schermi complanari, tenendo conto degli spazi fisici, e tornare ai ritagli singoli. |
| **Oggetti 3D** | Inserire parallelepipedi, tavoli, CDJ-3000X e DJM-V10 come riferimenti in scala. |
| **Progetti** | Creare, duplicare, esportare e recuperare versioni dei palchi. |
| **MCP** | Leggere e modificare il progetto aperto, acquisire la vista 3D e creare backup tramite un client MCP locale. |

### Da Resolume alla scena

```mermaid
flowchart LR
    A["Resolume Arena"] -->|Segnale NDI| B["Bridge locale"]
    B -->|Anteprima video| D["Schermi nella scena 3D"]
    A -->|Preset Advanced Output XML| C["Ritagli nella mappa dei pixel"]
    C --> D
```

Per un segnale NDI già mappato, **Output Transformation** determina dove leggere i pixel nel frame ricevuto. StageMap conserva **Input Selection** come riferimento e usa le misure dei cabinet o quelle impostate nel progetto per la geometria 3D. L’importazione legge le slice rettangolari dei preset salvati e segnala le trasformazioni che richiedono verifica. [Advanced Output in Resolume](https://resolume.com/support/en/advanced-output)

L’anteprima locale arriva a quattro sorgenti NDI, fino a 1280 px sul lato lungo e 25 fps in JPEG SDR. L’alpha viene composto sul nero. Il runtime NDI si installa separatamente.

---

## Progetti e recupero

StageMap salva il progetto nel browser e conserva copie versionate in `data/project-library/`. Se cambi browser o indirizzo e ritrovi il demo, apri **Progetti → Recupera dal disco** e scegli la versione del tuo palco. **Esporta** crea un file `.stagemap.json` che puoi trasferire e riaprire.

[Guida a salvataggio e recupero](LEGGIMI.md) · [Catalogo degli oggetti 3D](OGGETTI_3D.md)

## Controllo MCP

Il server MCP usa il trasporto **stdio** e controlla il progetto aperto in StageMap. Per registrarlo in Codex da questa cartella, dopo aver installato le dipendenze, esegui:

```sh
npm run mcp:register
```

La guida MCP descrive strumenti, backup e selezione della scheda da controllare. [Configurazione e comandi MCP](mcp/LEGGIMI.md)

---

## Sviluppo

| Cartella | Responsabilità |
| --- | --- |
| [`src/`](src/) | Interfaccia React, scena Three.js, mappa dei pixel e modello dei progetti |
| [`bridge/`](bridge/) | Ricezione NDI, stream MJPEG, import XML e archivio locale |
| [`mcp/`](mcp/) | Server MCP per StageMap |
| [`tests/`](tests/) | Test del modello, del bridge e dell’integrazione MCP |

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r bridge/requirements.txt

npm run build
npm test
npm run test:bridge
npm run test:mcp
```

La [CI di GitHub Actions](https://github.com/vicco0x/stagemap/actions/workflows/ci.yml) esegue il build e le tre suite senza una sorgente NDI attiva. Le licenze dei font inclusi sono in [`public/fonts/`](public/fonts/).
