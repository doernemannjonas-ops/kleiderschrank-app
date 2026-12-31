# Kleiderschrank

Private Web-App für ein einziges Konto: Kleidung wie in einem Shop verwalten und an einem festen
Bild kombinieren. Am Handy als App installierbar.

## Regeln für dieses Repo

Das Repo ist öffentlich.

- Keine Fotos, keine persönlichen Daten, keine geheimen Schlüssel committen.
- Im Frontend steht nur der öffentliche Supabase-Key (`src/data/project.ts`), nie der Service-Role-Key.
- `.gitignore` sperrt Bilddateien. Ausgenommen sind nur gezeichnete Platzhalter und die App-Symbole.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/design/tokens.css` | Farben, Schriften, Abstände, Rundungen, Bildformate: alles Aussehen zentral |
| `src/components/` | Wiederverwendbare Bausteine ohne eigene Logik |
| `src/features/` | Ansichten: `wardrobe` (Raster), `garment` (Detailseite, Formular), `dress` (Anziehen), `outfits`, `photos` (Bilder am Körper), `settings`, `account` |
| `src/cutout/` | Freistellen: Teile, Person und Kleidung erkennen, Kanten verfeinern, ausrichten |
| `src/domain/` | Regeln für Ebenen, Varianten, Filter und Farben, ohne Oberfläche |
| `src/data/` | Speicher. `store.ts` ist die Schnittstelle, `cloudStore.ts` bedient sie mit Supabase |
| `pwa/` | Service Worker für den Start ohne Netz |
| `supabase/migrations/` | Tabellen und Zugriffsregeln |

Jede Ebene ist ein transparentes Bild in der Größe des Basisbilds (1200 × 1800). Die Puppe legt die
Bilder nur übereinander, ohne KI.

## Daten und Zugriff

Daten und Bilder liegen in einem eigenen Supabase-Projekt im Gratis-Tarif.

- Nur eingetragene Adressen in `private.owner` können ein Konto haben. Alle anderen lehnt die Datenbank ab.
- Row Level Security gilt auf jeder Tabelle: nur eigene Zeilen, nur für das Besitzerkonto.
- Der Bucket `bilder` ist privat. Die App lädt Bilder über signierte Adressen, die eine Minute gelten.
- Bilder werden nie überschrieben, sondern unter neuem Pfad abgelegt. Das alte wird danach gelöscht.
- Fotos werden vor dem Hochladen verkleinert und neu gezeichnet. Dabei verschwinden alle Metadaten.
- Auf jedem Gerät liegt eine Kopie für den schnellen Start. Abmelden löscht sie.

Neues Projekt einrichten: Migration ausführen, die eigene Adresse in `private.owner` eintragen, das
Konto in Supabase unter „Authentication“ anlegen und `src/data/project.ts` anpassen.

## Freistellen im Browser

Die Erkennung läuft komplett auf dem Gerät mit MediaPipe und zwei Modellen von Google in
`src/assets/modelle`, alles unter Apache 2.0:

- „Selfie Multiclass“ findet Person und Kleidung am Körper.
- „Interactive Segmenter v2“ findet ein Teil auf einem Produktfoto, auf Wunsch durch Antippen.

Beides wird mit der App ausgeliefert, erst beim ersten Foto geladen und dann gespeichert.

MediaPipe würde von sich aus Nutzungsdaten (keine Bilder) an Google senden. Die
Content-Security-Policy in `vite.config.ts` erlaubt im Build nur Verbindungen zur Seite selbst und
zum eigenen Supabase-Projekt, und `npm run test:e2e` prüft das.

## Befehle

```bash
npm install
npm run dev          # Entwicklung
npm test             # Logik
npm run test:e2e     # Bedienung im Browser, Pixel 8a und Laptop, gegen ein nachgebautes Supabase
npm run platzhalter  # Platzhalter neu zeichnen
npm run icons        # App-Symbole neu erzeugen
```

Jeder Push auf `main` testet, baut und veröffentlicht über GitHub Pages.
