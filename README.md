# Kleiderschrank

Private Web-App: Kleidung verwalten und an einem festen Bild kombinieren.

**Stand: Look mit echten Fotos.** Eigene Fotos lassen sich auswählen, ausrichten und ausschneiden.
Bis dahin zeigt die App gezeichnete Platzhalter. Fotos, Outfits und Passformen liegen nur im Browser
des jeweiligen Geräts und werden nirgends hochgeladen.

## Regeln für dieses Repo

Das Repo ist öffentlich.

- Keine Fotos, keine persönlichen Daten, keine geheimen Schlüssel committen.
- Im Frontend steht später nur der öffentliche Supabase-Key, nie der Service-Role-Key.
- `.gitignore` sperrt Bilddateien. Ausgenommen sind nur die gezeichneten Platzhalter und die App-Symbole.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/design/tokens.css` | Farben, Schriften, Abstände, Rundungen, Bildformate: alles Aussehen zentral |
| `src/components/` | Wiederverwendbare Bausteine ohne eigene Logik |
| `src/features/` | Ansichten: `dress` (Anziehen, Anpassen), `outfits`, `photos` (Fotos hinzufügen und ausschneiden) |
| `src/cutout/` | Freistellen: Person und Kleidung erkennen, Kanten verfeinern, ausrichten |
| `src/domain/` | Regeln für Ebenen, Varianten und Passform, ohne Oberfläche |
| `src/data/` | Speicher. `store.ts` ist die Schnittstelle, die später Supabase bedient |

Jede Ebene ist ein transparentes Bild in der Größe des Basisbilds (1200 × 1800). Die Puppe legt die
Bilder nur übereinander, ohne KI.

## Freistellen im Browser

Die Erkennung läuft komplett auf dem Gerät mit MediaPipe und dem Modell „Selfie Multiclass“ von
Google (`src/assets/modelle`, beide Apache 2.0). Beides wird mit der App ausgeliefert und erst beim
ersten Foto geladen.

MediaPipe würde von sich aus Nutzungsdaten (keine Bilder) an Google senden. Die
Content-Security-Policy in `vite.config.ts` sperrt im Build jede Verbindung zu fremden Adressen, und
`npm run test:e2e` prüft das.

## Befehle

```bash
npm install
npm run dev          # Entwicklung
npm test             # Logik
npm run test:e2e     # Bedienung im Browser, Pixel 8a und Laptop
npm run platzhalter  # Platzhalter neu zeichnen
```

Jeder Push auf `main` testet, baut und veröffentlicht über GitHub Pages.
