# Stores and restaurants — build list for the storefront series

Source: Google Maps searches (restaurant / café / Bäckerei / Imbiss / Pizzeria / Geschäft around the Marktplatz and old town, 2026-12-05). Ranked by rating × ln(1 + reviews), so well-rated and much-reviewed places come first. Game coordinates: x = E − 500220.7, z = 5395107.5 − N (EPSG:25832). LGL id = building containing the point (prefix `DEBW_001000` omitted; `~n` = nearest footprint, n metres away). Rows marked ≈ have coordinates taken from another place with the same street address (Maps listing gave none).

Only the old town / city-centre ring was searched (about 60 places). Outer districts (Maichingen side, Breuningerland, Eschenried) are not covered yet. Overpass was down, so OSM POIs were not used.

**Done:** Evren Kebap (pilot, `shops.js`), Köz, 3 Mohren, Wirtshaus Zum Erdinger (Erdinger colours from brand, not yet Street-View-checked).  Supermarket fascias already exist via `shopFascia` (REWE, Kaufland, Netto, Al-Sham, Yazgülü, Parsian, Makawi, Hak Verdi); Stern Center, Lidl and Aldi have custom buildings.

| # | Name | Type | Address | Rating (reviews) | Game x, z | LGL id |
|---|---|---|---|---|---|---|
| 1 | Köz Restaurant & Cafe | Türkisches Restaurant | Mercedesstraße 14 | 4,8 (3068) | -257.7, 466.2 | spJBL |
| 2 | 3 Mohren | Restaurant | Lange Str. 25 | 4,6 (2212) | -160.9, -108.1 | spA8l |
| 3 | Wirtshaus Zum Erdinger | Deutsches Restaurant | Wettbachstraße 1 | 4,6 (1679) | -244.4, 97.2 | spDwJ |
| 4 | Fráula Café | Café | Vaihinger Str. 14 | 4,7 (1386) | 202.6, 75.3 | spAno |
| 5 | Sangam - Indisches Restaurant | Indisches Restaurant | Gartenstraße 24 | 4,8 (1172) | -254.0, 207.7 | spzJg |
| 6 | Gustaggio Pizzathek | Italienisches Restaurant | Mercedesstraße 3 | 4,3 (2256) | -119.7, 243.8 | spK0v |
| 7 | Kaufland Calwer Str. | Supermarkt | Calwer Str. 4 | 4,2 (2361) | -441.6, 147.1 | spBjo |
| 8 | Altstadtlokal „Funzel“ | Restaurant | Untere Vorstadt 12 | 4,3 (1928) | -220.3, 61.2 | spBnv |
| 9 | Stern Center | Einkaufszentrum | Mercedesstraße 12 | 3,7 (5619) | -329.4, 308.3 | spA2D |
| 10 | Wiesengarten | Biergarten | Sommerhofenpark 3 | 4,5 (1063) | 227.5, -772.5 | spDLW |
| 11 | Bei Schwejk | Tschechisches Restaurant | Zimmerstraße 49 | 4,7 (665) | -516.9, -252.7 | spDow |
| 12 | Action (Vaihinger Str.) | Schnäppchenmarkt | Vaihinger Str. 11-15 | 4,1 (1553) | 217.0, 43.5 | spCqr |
| 13 | Paulaner Sindelfingen | Deutsches Restaurant | Mercedesstraße 9 | 4,3 (880) | -173.2, 334.5 | spzbi |
| 14 | Calwer Carrée | Einkaufszentrum | Wettbachstraße 20 | 4,1 (980) | -428.7, 154.0 | spBjo |
| 15 | Come Sempre | Italienisches Restaurant | Lange Str. 1 | 4,4 (611) | -234.6, 53.3 | spAd0 |
| 16 | Parkrestaurant Stadthalle | Restaurant | Schillerstraße 23/2 | 4,4 (568) | 483.5, -110.5 | spCjv~1.8 |
| 17 | The House of Döner | Kebabimbiss | Mercedesstraße 1 | 4,5 (458) | ≈ -122.4, 194.1 | spzbh |
| 18 | Evren Kebap (done) | Kebabimbiss | Ziegelstraße 15 | 4,6 (351) | -56.8, -60.0 | spC4G |
| 19 | Café Bar Mojo | Café | Corbeil-Essonnes-Platz 2 | 4,7 (309) | -220.6, -230.1 | spCBd |
| 20 | Eiscafé Venedig | Eiscafé | Ziegelstraße 16 | 4,6 (301) | -17.8, -55.4 | spzJH~2.5 |
| 21 | AMAIA Restaurant | Restaurant | Bahnhofstraße 42 | 4,8 (225) | -56.6, 572.2 | spANN |
| 22 | Palast Kebap | Kebabimbiss | Mercedesstraße 9 | 4,5 (312) | ≈ -173.2, 334.5 | spzbi |
| 23 | Indian Palace | Indisches Restaurant | Mahdentalstraße 1 | 4,7 (236) | 576.9, 4.5 | spAwX |
| 24 | klein imbiss | Imbiss | Hanns-Martin-Schleyer-Straße 7 | 4,7 (222) | -205.1, 583.2 | spCdY~0.9 |
| 25 | Proper Pizza | Pizzeria | Hanns-Martin-Schleyer-Straße 7 | 4,7 (222) | -205.1, 583.2 | spCdY~0.9 |
| 26 | CELEBRE | Café | Untere Vorstadt 4 | 4,7 (194) | -148.1, 110.2 | spDjc |
| 27 | Woolworth | Kaufhaus | Mercedesstraße 12 | 4,1 (411) | -352.2, 305.2 | spA2D |
| 28 | Salva's Curry-Truck | Imbiss | Mercedesstraße 4 | 4,8 (163) | -147.5, 195.3 | spJyZ~1.5 |
| 29 | 's Café | Café | Turmgasse 7 | 4,5 (228) | -143.1, -7.7 | spDGA |
| 30 | Ristorante & Pizzeria Lorenzo Fiscella | Italienisches Restaurant | Vaihinger Str. 14 | 4,8 (159) | 217.5, 78.0 | spAno |
| 31 | Ōsaka Ramen & Sushi | Japanisches Restaurant | Untere Torgasse 5/1 | 4,8 (134) | -220.7, 105.0 | spDBJ |
| 32 | Mr. Eis | Eiscafé | Mercedesstraße 1 | 4,2 (258) | -122.4, 194.1 | spzbh |
| 33 | Ristorante Pizzeria Da Toni | Restaurant | Wettbachstraße 1 | 4,6 (154) | -254.1, 98.9 | spDwJ |
| 34 | Gyros bei Teo | Imbiss | Ziegelstraße 35 | 4,2 (211) | -161.3, -158.7 | spDtn |
| 35 | Action (Stern Center) | Schnäppchenmarkt | Mercedesstraße 12 | 4,3 (183) | -302.0, 318.4 | spA2D |
| 36 | Mikel Coffee | Coffeeshop | Mercedesstraße 11/1 | 4,7 (114) | -196.4, 399.8 | spzbi |
| 37 | Sehne Familienbäcker (Untere Vorstadt) | Bäckerei | Untere Vorstadt 5 | 4,0 (252) | -133.6, 149.4 | spAV5 |
| 38 | Alpi's Bowl | Restaurant | Wettbachstraße 12 | 4,8 (95) | -329.5, 145.9 | spBsG |
| 39 | Devran Kebap | Döner-Restaurant | Gartenstraße 22 | 4,8 (89) | ≈ -254.0, 207.7 | spzJg |
| 40 | Friends Cafe-Bar | Bar | Calwer Str. 16 | 4,5 (99) | -568.3, 172.7 | spBOr |
| 41 | KOA - Café & Bar | Café | Ziegelstraße 17 | 4,9 (66) | -66.6, -85.9 | spzJJ |
| 42 | Casa Vecchia zum Hirsch | Italienisches Restaurant | Ziegelstraße 32 | 4,7 (75) | -136.2, -173.2 | spC4J |
| 43 | Kramer's Stüble | Restaurant | Hanns-Martin-Schleyer-Straße 8 | 4,7 (71) | -157.3, 575.3 | spCFF |
| 44 | Bistro Planie | Kneipe | Planiestraße 9 | 4,5 (86) | -103.2, 66.8 | spCJc |
| 45 | Kovas Burger & Cevapcici | Burgerrestaurant | Bahnhofstraße 44 | 4,3 (97) | -46.5, 634.3 | spC0e~3 |
| 46 | Boso`s Imbiss | Imbiss | Marktplatz 11 | 4,7 (57) | -29.0, 77.8 | spJjG |
| 47 | Wochenmarkt / Markthalle | Markt | Marktplatz 10-11 | 4,6 (60) | -14.0, 98.4 | - |
| 48 | KrasSchnitzel | Restaurant | Mercedesstraße 12 | 4,6 (59) | -254.3, 401.3 | spA2D |
| 49 | Ciao Giulia | Eisdiele | Untere Vorstadt 19 | 4,2 (87) | -217.6, 84.7 | spDob |
| 50 | Pizzeria Italvino | Pizzeria | Obere Vorstadt 19 | 4,6 (58) | -220.5, -274.8 | spA87 |
| 51 | Bier Bar Ethno | Bar | Lange Str. 24 | 4,9 (42) | -169.7, -32.3 | spA8j |
| 52 | Einfach Brot | Bäckerei | Bahnhofstraße 1 | 4,9 (41) | -58.5, 156.1 | spJfD |
| 53 | Sehne Familienbäcker (Mercedesstraße) | Bäckerei | Mercedesstraße 5/1 | 4,1 (85) | -153.6, 284.4 | spJXK |
| 54 | Marktstüble | Kneipe | Untere Vorstadt 1 | 4,3 (63) | -90.4, 148.5 | spC0W |
| 55 | CAFÉ & MORE am Marktplatz | Café | Marktplatz 5/1 | 4,1 (69) | -64.2, 133.0 | spAcw |
| 56 | Café Lagano | Bar | Planiestraße 18 | 4,8 (36) | -69.4, -37.9 | spCJk |
| 57 | Eiscafé Glasshouse | Eiscafé | Gartenstraße 25/1 | 4,5 (27) | -194.5, 271.3 | spA2D |
| 58 | Bäckerei Keim | Bäckerei | Mercedesstraße 12 | 3,0 (94) | -343.0, 344.7 | spA2D |
| 59 | GEERS Hörgeräte | Hörgeräteakustiker | Untere Vorstadt 11 | 4,1 (22) | -173.9, 123.9 | spDo8 |
| 60 | Sehne Familienbäcker (Calwer Str.) | Bäckerei | Calwer Str. 4 | 3,5 (31) | -416.3, 147.2 | spBjo |
