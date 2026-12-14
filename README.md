# Pasti – carne sì o no

Web app installabile (PWA) per segnare se a pranzo e a cena hai mangiato carne.
HTML/CSS/JS senza dipendenze e senza build. I dati restano in `localStorage` sul telefono.

## Provarla sul Mac

```sh
cd ~/pasti-tracker
python3 -m http.server 8000
```

Apri http://localhost:8000 (meglio con gli strumenti per sviluppatori in modalità iPhone).

## Installarla sull'iPhone

Serve un indirizzo **HTTPS** (es. GitHub Pages). Poi, dall'iPhone:

1. apri l'indirizzo in **Safari**
2. Condividi → **Aggiungi alla schermata Home**

Da quel momento si apre a tutto schermo e funziona anche offline.

> Con `http://<ip-del-mac>:8000` dalla stessa Wi-Fi puoi vederla sul telefono,
> ma senza HTTPS non funziona offline. Inoltre i dati sono legati all'indirizzo:
> passando a un altro URL usa **Esporta/Importa backup**.

## Aggiornare l'app

Dopo aver modificato i file, aumenta `CACHE` in `sw.js` (es. `pasti-v2`):
così il telefono scarica la nuova versione alla successiva apertura.

## Struttura

- `index.html`: le tre schermate (Oggi, Calendario, Statistiche)
- `styles.css`: stile, con tema chiaro e scuro automatico
- `app.js`: logica e salvataggio (`localStorage`, chiave `pasti-tracker:v1`)
- `sw.js`: service worker per l'uso offline
- `manifest.webmanifest` e `icons/`: installazione e icone

Formato dei dati e del backup:

```json
{ "version": 1, "days": { "2026-12-14": { "pranzo": "nocarne", "cena": "carne" } } }
```
