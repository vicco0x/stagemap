# StageMap

Visualizer LED locale per macOS. Progetta un palco in 3D e assegna a ogni schermo un ritaglio video indipendente. Puoi provare la scena con il pattern integrato o vedere in anteprima le uscite NDI di Resolume.

| Nel palco | Nella mappa video |
| --- | --- |
| Dimensioni in metri, posizione, orientamento e gruppi | Sorgente e rettangolo di campionamento in pixel |
| Tavoli, CDJ-3000X e DJM-V10 come riferimenti in scala | Importazione delle slice rettangolari dall’Advanced Output |
| Tipi di pannelli LED e risoluzione fisica | Composizione continua per un gruppo di schermi |

## Avvio su Mac

Servono Node.js 22.12 o successivo e Python 3.10 o successivo. Il primo avvio scarica le dipendenze. Il pattern dimostrativo funziona senza Resolume o runtime NDI.

```sh
git clone https://github.com/vicco0x/stagemap.git
cd stagemap
./Avvia\ StageMap.command
```

Si apre [StageMap su questo Mac](http://127.0.0.1:9010/). Puoi avviarlo anche con un doppio clic su **Avvia StageMap.command** e fermarlo con **Ferma StageMap.command**.

1. Prova il pattern integrato, poi modifica la posizione di uno schermo nella vista 3D e il suo ritaglio nella mappa.
2. Per il video dal vivo, installa il runtime NDI e attiva un’uscita NDI in Resolume. Aggiungi la sorgente a StageMap e assegnala dal pannello **Mapping**.
3. Per usare un preset salvato, apri **Resolume** nella barra superiore e importa l’Advanced Output. I ritagli NDI seguono **Output Transformation**. Controlla le associazioni nell’anteprima prima di applicarle.

[Guida operativa](LEGGIMI.md) · [Oggetti 3D](OGGETTI_3D.md) · [Controllo MCP](mcp/LEGGIMI.md)

## Progetti e recupero

StageMap salva nel browser e conserva versioni su disco in `data/project-library/`. Se cambi browser o indirizzo e vedi la scena dimostrativa, apri **Progetti → Recupera dal disco** e scegli la copia del tuo palco. **Esporta** crea un file `.stagemap.json` trasferibile.

## Sviluppo

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r bridge/requirements.txt
npm run build
npm test
npm run test:bridge
npm run test:mcp
```

| Cartella | Contenuto |
| --- | --- |
| `src/` | Interfaccia React, scena Three.js e modello del progetto |
| `bridge/` | Ricevitore NDI, anteprima MJPEG, lettura preset e archivio locale |
| `mcp/` | Server MCP per il progetto aperto in StageMap |
| `tests/` | Test del modello, del bridge e dell’integrazione MCP |

GitHub Actions esegue la compilazione e le tre suite. Il collaudo automatico funziona senza un’uscita NDI attiva.

L’anteprima video è SDR e arriva a 1280 px e 25 fps, con l’opacità NDI composta sul nero dello schermo. L’importazione dei preset legge il mapping esistente per la simulazione. Il runtime NDI si installa a parte. Le licenze dei font sono in [public/fonts](public/fonts).

[Documentazione NDI](https://docs.ndi.video/) · [Documentazione Resolume](https://resolume.com/support/en/NDI_inputs_and_outputs)
