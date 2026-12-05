# Ship-Sips
Dein digitaler Bierdeckel für die hohe See. · Version 1.1

## Installation (iPhone)
1. Seite in **Safari** öffnen.
2. Teilen-Symbol → **Zum Home-Bildschirm**.
3. App einmal **mit Internet** vom Home-Bildschirm starten – danach läuft sie komplett offline.

## Dateien
`index.html` · `manifest.json` · `sw.js` · `icon-180.png` · `icon-192.png` · `icon-512.png` · `jspdf.umd.min.js` (PDF-Export offline)

## Neue Version veröffentlichen
1. Dateien auf GitHub hochladen (alle geänderten Dateien ersetzen).
2. Versionsnummer erhöhen: `APP_VERSION` in `index.html` **und** `VERSION` in `sw.js` (z. B. 1.1 → 1.2).
3. Die App prüft selbst auf Updates (beim Start, beim Zurückkehren in die App, alle 30 Minuten). Ein goldenes Banner meldet die neue Version – „Jetzt“ lädt sie. Manuell: Einstellungen → App-Update → „Jetzt nach Updates suchen“.
4. Hilft das nicht: Einstellungen → App-Update → „Probleme? App komplett neu laden“. Reisedaten bleiben erhalten.

## Neues Icon auf dem Home-Bildschirm
iOS speichert das Icon beim Hinzufügen: App vom Home-Bildschirm entfernen und erneut hinzufügen. Vorher ein **Backup** erstellen.
