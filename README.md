# Wunschwerk

Familien-Web-App für die Wünsche unserer Kinder zu Geburtstag, Weihnachten, Ostern & Co.
Caro (Admin) trägt Wünsche ein, die Familie reserviert Geschenke („Nehme ich“), macht Vorschläge
und sieht im eigenen Einkaufszettel, was noch zu kaufen ist.

## Starten

```bash
cd app
npm install
npm run dev      # Entwicklung
npm run build    # fertige Web-App nach app/dist
```

## Stand

- Alle Funktionen laufen, die Daten liegen vorerst **lokal im Browser** (`app/src/store.js`).
- Als Nächstes: Supabase (gemeinsame Daten), Anmeldung per Magic Link, Push-Nachrichten.
- Familien- und Kinderfotos liegen in `app/public/private/` und werden **nicht** eingecheckt (öffentliches Repo).
  Ohne die Fotos zeigt die App das Logo und Anfangsbuchstaben.

## Ordner

- `app/`: die eigentliche App (React + Vite, PWA)
- `prototypes/`: die klickbaren Design-Entwürfe
