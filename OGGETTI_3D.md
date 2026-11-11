# Oggetti 3D e postazione DJ

Nella barra laterale scegli **Oggetti 3D**. La libreria include:

- **Parallelepipedo**: volume pieno con larghezza, altezza, profondità e colore personalizzabili.
- **Tavolo**: piano con quattro gambe, con ingombro personalizzabile.
- **CDJ-3000X**: modello visivo semplificato con scocca, jog wheel, display e pulsanti.
- **DJM-V10**: modello visivo semplificato con sei canali, controlli e fader.
- **Postazione DJ**: crea un tavolo, due CDJ-3000X e un DJM-V10 già posizionati sul piano.

I modelli degli apparecchi sono rappresentazioni leggere costruite per la previsualizzazione, non modelli CAD del produttore. I controlli sono grafici, senza funzioni audio o interazione con gli apparecchi reali.

## Misure e posizionamento

Tutte le quote sono in metri. **X/Y/Z individuano il centro del volume**; Y è l’altezza, Z la profondità. Yaw/Pitch/Roll ruotano ogni oggetto attorno al proprio centro.

Gli ingombri nominali degli apparecchi seguono le specifiche ufficiali, in ordine larghezza × profondità × altezza:

| Modello | L × P × A |
| --- | --- |
| CDJ-3000X | 344,6 × 490,4 × 130,1 mm |
| DJM-V10 | 437,6 × 467,0 × 107,9 mm |

Le misure degli apparecchi sono consultabili nell’inspector; le tre dimensioni di tavoli e parallelepipedi sono modificabili. Il colore del corpo è modificabile per ogni elemento.

**Sposta selezione** abilita il trascinamento degli oggetti sul piano orizzontale X/Z. Per alzarli o abbassarli modifica Y. Gli schermi continuano a trascinarsi sul proprio piano X/Y.

**Inquadra selezione** avvicina la camera agli elementi scelti: è utile per osservare gli apparecchi, molto più piccoli degli schermi. Puoi continuare a orbitare e fare zoom; Ripristina camera torna alla vista generale.

## Appoggio sul piano

- **Appoggia la selezione a terra** trasla verso Y=0 il fondo dell’oggetto o del gruppo selezionato, considerando anche l’ingombro ruotato.
- **Appoggia sul piano superiore** allinea la quota inferiore al piano di un tavolo o parallelepipedo non inclinato. Cambia solo Y: posiziona anche X/Z sopra il piano. Non viene creato un legame permanente fra oggetto e tavolo.
- Gli apparecchi della postazione pronta sono già appoggiati sul tavolo.

Per muovere insieme tavolo e apparecchi, selezionali con **Shift + clic** o **Seleziona tutti**, poi trascina o modifica una coordinata: lo spostamento viene applicato a tutta la selezione mantenendo le distanze. Le rotazioni restano individuali.

## Salvataggio e compatibilità

Gli oggetti vengono salvati nello stesso progetto degli schermi e partecipano a esportazione, importazione, annullamento e ripetizione. I progetti precedenti si aprono senza modificare schermi, sorgenti o ritagli. Gli elementi 3D non ricevono NDI e non creano nuove uscite video; possono coprire gli schermi nella scena secondo la loro posizione fisica.

Per una scena leggera, questa versione ammette fino a 100 oggetti. I dettagli statici dei modelli vengono riutilizzati durante il trascinamento, evitando di ricostruirli per ogni movimento.

## Controllo MCP

Il server include anche `stagemap_add_objects`, `stagemap_update_objects`, `stagemap_remove_objects` e `stagemap_add_dj_booth`. Gli oggetti sono restituiti nel campo opzionale `project.objects` e si possono selezionare con `stagemap_set_view`.

I batch supportano inoltre `add_objects`, `update_objects`, `remove_objects`, `translate_objects` e `add_dj_booth`, mantenendo backup, controllo delle revisioni e annullamento. Se il client MCP era già collegato alla versione precedente, ricollegalo per caricare i nuovi strumenti.

## Verifiche eseguite

Test automatici: compatibilità dei vecchi progetti, misure ufficiali, appoggio della postazione sul tavolo, trasformazioni senza variazioni agli schermi, quote di volumi ruotati, convalida e atomicità delle operazioni. Test con il client MCP ufficiale per creazione, modifica e rimozione degli oggetti.

Nel browser: aggiunta della postazione, modifica delle dimensioni di un parallelepipedo, trascinamento X/Z, appoggio a terra e sul tavolo, duplicazione, eliminazione, annullamento, esportazione e riapertura. La prova è stata effettuata in una scena separata. Dopo l’aggiornamento della scheda originale è stata verificata la conservazione integrale del progetto live con 12 schermi.

Fonti: [AlphaTheta — CDJ-3000X, specifiche](https://downloads.support.alphatheta.com/manuals/dj-players/CDJ-3000X/html/en/000_CDJ-3000X_IM_01_EN_DRI1956-A_en/Specifications/Specifications.htm), [Pioneer DJ — DJM-V10, specifiche](https://www.pioneerdj.com/en/news/2020/djm-v10-6-channel-professional-dj-mixer/).
