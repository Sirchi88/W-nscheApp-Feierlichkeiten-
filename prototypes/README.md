# Design-Prototypen (ohne Backend)

Drei klickbare Entwürfe mit Splash-Screen (Familienfoto, Caro zwinkert):

- `src/vorschlag-1.html`: **Café Bold**, große Schrift wie im Café-Linde-Beispiel, Latte-Creme / Kaffeebraun / Senfgelb
- `src/vorschlag-2.html`: **Weich & verspielt**, Serifenschrift, Pastellkarten, 2-spaltiges Raster
- `src/vorschlag-3.html`: **Abendlicht**, dunkles Kaffeebraun, Wünsche als Tickets mit Stempel, Einkaufszettel als Kassenbon
- `src/vorschlag-3a.html` / `3b` / `3c`: Abendlicht mit modernen Schriften (Geist, Bricolage Grotesque, Outfit)

Bauen (bettet Foto und Zwinker-Auge ein, Ergebnis in `dist/`):

```
python3 prototypes/build.py
```

Das Familienfoto liegt nur lokal in `prototypes/assets/familie.jpg` und wird bewusst nicht ins Repo eingecheckt.
`assets/make_wink.py` erzeugt aus dem Foto das geschlossene Auge (`caro-zwinkern.png`).
